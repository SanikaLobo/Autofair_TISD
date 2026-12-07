package com.autofair.mumbai;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * Native bits the web app can't do on its own. JS side: lib/autofairNative.ts
 * - readText: reads text in a photo with Google ML Kit (model bundled in the app, so it is fast and offline)
 * - sendSms: opens the SMS app with the SOS message to every emergency contact
 * - startRide / stopRide / rideState: the background ride tracker (RideService)
 * - setAutoDetect: "In an auto?" / "Ride over?" prompts from activity recognition (AutoDetect)
 * - events: "appAction" { action: sos | start | end | plate | fare, source } from notifications,
 *   the SOS gestures and the home-screen widget; "rideStopped" { reason } when the tracker stops itself
 */
@CapacitorPlugin(
    name = "AutoFairNative",
    permissions = {
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" }),
        @Permission(alias = "activity", strings = { "android.permission.ACTIVITY_RECOGNITION" }),
    }
)
public class AutoFairNativePlugin extends Plugin {

    private static AutoFairNativePlugin instance;

    @Override
    public void load() {
        instance = this;
        handleAppIntent(getActivity().getIntent()); // app opened from a notification or the widget
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handleAppIntent(intent);
    }

    private void handleAppIntent(Intent intent) {
        if (intent == null || !intent.hasExtra("autofair")) return;
        String action = intent.getStringExtra("autofair");
        String source = intent.getStringExtra("source");
        intent.removeExtra("autofair");
        if (action != null) emitAction(action, source);
    }

    /** Opens the app; the web side receives { action } through the "appAction" event. */
    static Intent appIntent(Context ctx, String action) {
        Intent i = new Intent(ctx, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (action != null) i.putExtra("autofair", action);
        return i;
    }

    static void emitAction(String action, String source) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("action", action);
        if (source != null) data.put("source", source);
        instance.notifyListeners("appAction", data, true); // kept until the web app is listening
    }

    static void emit(String event, String reason) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("reason", reason);
        instance.notifyListeners(event, data, true);
    }

    // ---------- text reading ----------

    private TextRecognizer recognizer;

    @PluginMethod
    public void readText(PluginCall call) {
        try {
            byte[] bytes = Base64.decode(call.getString("image", ""), Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bmp == null) { call.reject("Not an image"); return; }
            if (recognizer == null) recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            int rotation = call.getInt("rotation", 0); // 0, 90, 180 or 270: plates and meters held sideways
            recognizer.process(InputImage.fromBitmap(bmp, rotation))
                .addOnSuccessListener((Text result) -> {
                    JSArray lines = new JSArray();
                    for (Text.TextBlock block : result.getTextBlocks()) {
                        for (Text.Line line : block.getLines()) lines.put(line.getText());
                    }
                    JSObject res = new JSObject();
                    res.put("text", result.getText());
                    res.put("lines", lines);
                    call.resolve(res);
                })
                .addOnFailureListener((Exception e) -> call.reject("Text reading failed: " + e.getMessage()));
        } catch (Exception e) {
            call.reject("Text reading failed: " + e.getMessage());
        }
    }

    // ---------- SMS ----------

    /**
     * Opens the SMS app with every emergency contact and the SOS message filled in; the passenger presses Send.
     * (Sending silently needs the SEND_SMS permission, which Google Play Protect blocks for sideloaded apps.)
     */
    @PluginMethod
    public void sendSms(PluginCall call) {
        try {
            JSArray numbers = call.getArray("numbers", new JSArray());
            StringBuilder to = new StringBuilder();
            for (int i = 0; i < numbers.length(); i++) {
                if (i > 0) to.append(';');
                to.append(numbers.getString(i));
            }
            Intent sms = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(to.toString())))
                .putExtra("sms_body", call.getString("message", ""))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(sms);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open the SMS app: " + e.getMessage());
        }
    }

    // ---------- ride tracking ----------

    @PluginMethod
    public void startRide(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "locationPermissionDone");
            return;
        }
        askNotificationsThenStart(call);
    }

    @PermissionCallback
    private void locationPermissionDone(PluginCall call) {
        if (getPermissionState("location") == PermissionState.GRANTED) askNotificationsThenStart(call);
        else call.reject("Location permission denied", "PERMISSION_DENIED");
    }

    private void askNotificationsThenStart(PluginCall call) {
        // Android 13+ needs permission to show the "Ride in progress" notification; the ride runs either way
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsPermissionDone");
            return;
        }
        startRideNow(call);
    }

    @PermissionCallback
    private void notificationsPermissionDone(PluginCall call) {
        startRideNow(call);
    }

    private void startRideNow(PluginCall call) {
        Intent i = new Intent(getContext(), RideService.class)
            .putExtra("tripId", call.getString("tripId"))
            .putExtra("apiBase", call.getString("apiBase"))
            .putExtra("token", call.getString("token"))
            .putExtra("gestures", !Boolean.FALSE.equals(call.getBoolean("gestures", true)));
        ContextCompat.startForegroundService(getContext(), i);
        call.resolve();
    }

    @PluginMethod
    public void stopRide(PluginCall call) {
        JSObject res = new JSObject();
        res.put("distanceKm", RideService.distanceKm);
        getContext().startService(new Intent(getContext(), RideService.class).setAction(RideService.ACTION_STOP));
        call.resolve(res);
    }

    @PluginMethod
    public void detectedStart(PluginCall call) {
        // Where auto-detect last saw the passenger get into a vehicle (empty if never / unknown)
        android.content.SharedPreferences p = getContext().getSharedPreferences("autofair", android.content.Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        String lat = p.getString("startLat", null), lng = p.getString("startLng", null);
        if (lat != null && lng != null) {
            r.put("lat", Double.parseDouble(lat));
            r.put("lng", Double.parseDouble(lng));
            r.put("at", p.getLong("startAt", 0));
        }
        call.resolve(r);
    }

    @PluginMethod
    public void rideState(PluginCall call) {
        JSObject res = new JSObject();
        res.put("active", RideService.running);
        res.put("tripId", RideService.tripId);
        res.put("distanceKm", RideService.distanceKm);
        call.resolve(res);
    }

    // ---------- automatic ride detection ----------

    @PluginMethod
    public void setAutoDetect(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        if (on && Build.VERSION.SDK_INT >= 29 && getPermissionState("activity") != PermissionState.GRANTED) {
            requestPermissionForAlias("activity", call, "activityPermissionDone");
            return;
        }
        AutoDetect.setOn(getContext(), on);
        call.resolve(enabled(on));
    }

    @PermissionCallback
    private void activityPermissionDone(PluginCall call) {
        boolean granted = getPermissionState("activity") == PermissionState.GRANTED;
        AutoDetect.setOn(getContext(), granted);
        call.resolve(enabled(granted));
    }

    @PluginMethod
    public void getAutoDetect(PluginCall call) {
        call.resolve(enabled(AutoDetect.isOn(getContext())));
    }

    private static JSObject enabled(boolean on) {
        JSObject res = new JSObject();
        res.put("enabled", on);
        return res;
    }
}
