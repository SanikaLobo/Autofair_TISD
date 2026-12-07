package com.autofair.mumbai;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Runs only while a ride is on (the ongoing "Ride in progress" notification).
 * - GPS every ~10 s, skipping fixes under 15 m apart, so the phone isn't woken more than needed
 * - uploads points every 30 s for the family's live link (kept and retried if offline)
 * - stops by itself after 10 minutes without moving, so a forgotten ride never drains the battery
 * - SOS gestures: shake the phone hard 3 times, or press the power button 5 times
 */
public class RideService extends Service implements SensorEventListener {

    static final String ACTION_STOP = "com.autofair.mumbai.STOP_RIDE";
    private static final String CHANNEL = "ride";
    private static final String SOS_CHANNEL = "sos";
    private static final int NOTIF_ID = 42;
    private static final int SOS_NOTIF_ID = 43;
    private static final long UPLOAD_MS = 30_000;
    private static final long IDLE_STOP_MS = 10 * 60_000;

    static volatile boolean running = false;
    static volatile String tripId = null;
    static volatile double distanceKm = 0;

    private String apiBase;
    private String token;
    private boolean gestures;

    private FusedLocationProviderClient fused;
    private LocationCallback locationCallback;
    private Location last;
    private long lastMoveAt;
    private final List<JSONObject> buffer = new ArrayList<>();

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService network = Executors.newSingleThreadExecutor();

    private SensorManager sensors;
    private final long[] shakes = new long[3];
    private int shakeCount = 0;
    private final ArrayDeque<Long> screenToggles = new ArrayDeque<>();
    private BroadcastReceiver screenReceiver;
    private long lastSosAt = 0;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (running) return START_REDELIVER_INTENT;

        tripId = intent.getStringExtra("tripId");
        apiBase = intent.getStringExtra("apiBase");
        token = intent.getStringExtra("token");
        gestures = intent.getBooleanExtra("gestures", true);
        distanceKm = 0;

        createChannels(this);
        Notification n = rideNotification();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        else startForeground(NOTIF_ID, n);

        running = true;
        lastMoveAt = System.currentTimeMillis();
        startLocation();
        if (gestures) startGestures();
        handler.postDelayed(tick, UPLOAD_MS);
        return START_REDELIVER_INTENT;
    }

    // ---------- location ----------

    @SuppressLint("MissingPermission") // checked by the plugin before the service starts
    private void startLocation() {
        fused = LocationServices.getFusedLocationProviderClient(this);
        LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10_000)
            .setMinUpdateIntervalMillis(5_000)
            .setMinUpdateDistanceMeters(15)
            .build();
        locationCallback = new LocationCallback() {
            @Override
            public void onLocationResult(LocationResult result) {
                for (Location l : result.getLocations()) onFix(l);
            }
        };
        try {
            fused.requestLocationUpdates(request, locationCallback, Looper.getMainLooper());
        } catch (SecurityException e) {
            stopSelf(); // no location permission
        }
    }

    private void onFix(Location l) {
        if (l.getAccuracy() > 50) return; // too rough to measure a ride with
        long now = System.currentTimeMillis();
        if (last != null) {
            float metres = last.distanceTo(l);
            if (metres < 5) return;
            double seconds = (l.getTime() - last.getTime()) / 1000.0;
            if (seconds > 0 && metres / seconds > 33) return; // > 120 km/h: a GPS jump, not an auto
            distanceKm += metres / 1000.0;
            if (metres > 30) lastMoveAt = now;
        } else {
            lastMoveAt = now;
        }
        last = l;
        try {
            JSONObject p = new JSONObject();
            p.put("lat", l.getLatitude());
            p.put("lng", l.getLongitude());
            p.put("t", l.getTime());
            synchronized (buffer) { buffer.add(p); }
        } catch (Exception ignored) {}
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            upload();
            if (System.currentTimeMillis() - lastMoveAt > IDLE_STOP_MS) {
                AutoDetect.notifyRideOver(RideService.this);
                AutoFairNativePlugin.emit("rideStopped", "idle");
                stopSelf();
                return;
            }
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.notify(NOTIF_ID, rideNotification());
            handler.postDelayed(this, UPLOAD_MS);
        }
    };

    /** Sends buffered points; on failure they stay in the buffer for the next try. */
    private void upload() {
        final List<JSONObject> batch;
        synchronized (buffer) {
            if (buffer.isEmpty() || tripId == null || apiBase == null) return;
            batch = new ArrayList<>(buffer.subList(0, Math.min(buffer.size(), 200)));
        }
        final String url = apiBase + "/trips/" + tripId + "/points";
        final String auth = token;
        network.execute(() -> {
            HttpURLConnection c = null;
            try {
                JSONObject body = new JSONObject();
                body.put("points", new JSONArray(batch));
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setRequestMethod("POST");
                c.setConnectTimeout(10_000);
                c.setReadTimeout(10_000);
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                if (auth != null) c.setRequestProperty("Authorization", "Bearer " + auth);
                try (OutputStream out = c.getOutputStream()) {
                    out.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
                int code = c.getResponseCode();
                if (code >= 200 && code < 300 || code == 400) {
                    synchronized (buffer) { buffer.removeAll(batch); } // 400: bad points, retrying can't help
                } else if (code == 404) {
                    handler.post(this::stopSelf); // the ride was ended elsewhere
                }
            } catch (Exception ignored) {
                // offline: keep the points
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    // ---------- SOS gestures ----------

    private void startGestures() {
        sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
        Sensor accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (accel != null) sensors.registerListener(this, accel, SensorManager.SENSOR_DELAY_UI);

        // The screen turns on/off with every power-button press, even on the lock screen
        screenReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long now = System.currentTimeMillis();
                screenToggles.addLast(now);
                while (!screenToggles.isEmpty() && now - screenToggles.peekFirst() > 4_000) screenToggles.pollFirst();
                if (screenToggles.size() >= 5) {
                    screenToggles.clear();
                    triggerSos("power");
                }
            }
        };
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        ContextCompat.registerReceiver(this, screenReceiver, f, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        float x = e.values[0], y = e.values[1], z = e.values[2];
        double g = Math.sqrt(x * x + y * y + z * z) / SensorManager.GRAVITY_EARTH;
        if (g < 2.7) return; // a hard, deliberate shake; bumps on the road stay well below this
        long now = System.currentTimeMillis();
        long prev = shakes[(shakeCount + 2) % 3];
        if (now - prev < 250) return; // one shake, not three
        shakes[shakeCount % 3] = now;
        shakeCount++;
        if (shakeCount >= 3 && now - shakes[shakeCount % 3] < 1_500) {
            shakeCount = 0;
            triggerSos("shake");
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    /** Opens the app on the SOS countdown (over the lock screen). The passenger can still cancel there. */
    private void triggerSos(String source) {
        long now = System.currentTimeMillis();
        if (now - lastSosAt < 30_000) return;
        lastSosAt = now;

        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) v.vibrate(VibrationEffect.createWaveform(new long[] { 0, 400, 150, 400, 150, 400 }, -1));

        Intent open = AutoFairNativePlugin.appIntent(this, "sos").putExtra("source", source);
        PendingIntent pi = PendingIntent.getActivity(this, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, SOS_CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle("SOS in 5 seconds")
            .setContentText("Open AutoFair to cancel")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(pi, true)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build();
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(SOS_NOTIF_ID, n);

        // App already open: show the countdown right away
        AutoFairNativePlugin.emitAction("sos", source);
    }

    // ---------- notifications ----------

    static void createChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        NotificationChannel ride = new NotificationChannel(CHANNEL, "Ride in progress", NotificationManager.IMPORTANCE_LOW);
        ride.setDescription("Shown while AutoFair is tracking a ride");
        nm.createNotificationChannel(ride);
        NotificationChannel sos = new NotificationChannel(SOS_CHANNEL, "SOS", NotificationManager.IMPORTANCE_HIGH);
        sos.setDescription("Emergency alerts");
        nm.createNotificationChannel(sos);
        NotificationChannel tips = new NotificationChannel(AutoDetect.CHANNEL, "Ride suggestions", NotificationManager.IMPORTANCE_DEFAULT);
        tips.setDescription("\"In an auto?\" and \"Ride over?\" prompts");
        nm.createNotificationChannel(tips);
    }

    private Notification rideNotification() {
        PendingIntent open = PendingIntent.getActivity(this, 1, AutoFairNativePlugin.appIntent(this, null),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent end = PendingIntent.getActivity(this, 2, AutoFairNativePlugin.appIntent(this, "end"),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String text = String.format(Locale.US, "%.1f km", distanceKm) + (gestures ? " · SOS: shake 3× or press power 5×" : "");
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("Ride in progress")
            .setContentText(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .addAction(0, "End ride", end)
            .build();
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(tick);
        if (fused != null && locationCallback != null) fused.removeLocationUpdates(locationCallback);
        if (sensors != null) sensors.unregisterListener(this);
        if (screenReceiver != null) unregisterReceiver(screenReceiver);
        upload(); // last points
        network.shutdown();
        super.onDestroy();
    }
}
