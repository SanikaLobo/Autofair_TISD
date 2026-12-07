package com.autofair.mumbai;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;

import com.google.android.gms.location.ActivityRecognition;
import com.google.android.gms.location.ActivityTransition;
import com.google.android.gms.location.ActivityTransitionEvent;
import com.google.android.gms.location.ActivityTransitionRequest;
import com.google.android.gms.location.ActivityTransitionResult;
import com.google.android.gms.location.DetectedActivity;
import com.google.android.gms.location.LocationServices;

import java.util.ArrayList;
import java.util.List;

/**
 * Notices when the passenger gets into and out of a vehicle, for people who don't book through an app.
 * Uses Android's activity recognition (motion sensors, no GPS), so it costs almost no battery.
 * It never starts tracking on its own: it asks "In an auto?" and "Ride over?" with a notification.
 */
public class AutoDetect {

    static final String CHANNEL = "ride_tips";
    private static final String PREFS = "autofair";
    private static final String KEY = "autoDetect";
    private static final int ASK_START_ID = 44;
    private static final int ASK_END_ID = 45;

    static boolean isOn(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY, false);
    }

    static void setOn(Context ctx, boolean on) {
        SharedPreferences.Editor e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        e.putBoolean(KEY, on).apply();
        if (on) register(ctx); else unregister(ctx);
    }

    private static PendingIntent pendingIntent(Context ctx) {
        Intent i = new Intent(ctx, Receiver.class);
        // Activity recognition fills in the result, so this one must be mutable
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
    }

    @SuppressLint("MissingPermission") // asked for by the plugin; a SecurityException is caught
    static void register(Context ctx) {
        List<ActivityTransition> t = new ArrayList<>();
        t.add(transition(DetectedActivity.IN_VEHICLE, ActivityTransition.ACTIVITY_TRANSITION_ENTER));
        t.add(transition(DetectedActivity.IN_VEHICLE, ActivityTransition.ACTIVITY_TRANSITION_EXIT));
        try {
            ActivityRecognition.getClient(ctx).requestActivityTransitionUpdates(new ActivityTransitionRequest(t), pendingIntent(ctx));
        } catch (SecurityException ignored) {
            // permission missing: the switch in the app asks for it first
        }
    }

    @SuppressLint("MissingPermission")
    static void unregister(Context ctx) {
        try {
            ActivityRecognition.getClient(ctx).removeActivityTransitionUpdates(pendingIntent(ctx));
        } catch (SecurityException ignored) {}
    }

    private static ActivityTransition transition(int activity, int type) {
        return new ActivityTransition.Builder().setActivityType(activity).setActivityTransition(type).build();
    }

    /** Remember roughly where the passenger got in, so the fare can be checked even if the app wasn't open. */
    @SuppressLint("MissingPermission")
    static void rememberStart(Context ctx) {
        final SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            LocationServices.getFusedLocationProviderClient(ctx).getLastLocation().addOnSuccessListener(loc -> {
                if (loc == null) return;
                p.edit().putString("startLat", String.valueOf(loc.getLatitude())).putString("startLng", String.valueOf(loc.getLongitude()))
                    .putLong("startAt", System.currentTimeMillis()).apply();
            });
        } catch (SecurityException ignored) {
            // no location permission in the background: the app asks the passenger instead
        }
    }

    static void notifyRideStart(Context ctx) {
        ask(ctx, ASK_START_ID, "In an auto?", "Tap to start the ride: live link for family and SOS gestures", "start");
    }

    static void notifyRideOver(Context ctx) {
        ask(ctx, ASK_END_ID, "Ride over?", "Scan the meter to check the fare", "end");
    }

    private static void ask(Context ctx, int id, String title, String text, String action) {
        RideService.createChannels(ctx);
        PendingIntent pi = PendingIntent.getActivity(ctx, id, AutoFairNativePlugin.appIntent(ctx, action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_directions)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setTimeoutAfter(15 * 60_000) // stale prompts disappear
            .build();
        ((NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE)).notify(id, n);
    }

    /** Vehicle enter/exit events from activity recognition. */
    public static class Receiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (!ActivityTransitionResult.hasResult(intent)) return;
            ActivityTransitionResult result = ActivityTransitionResult.extractResult(intent);
            if (result == null) return;
            for (ActivityTransitionEvent e : result.getTransitionEvents()) {
                if (e.getActivityType() != DetectedActivity.IN_VEHICLE) continue;
                boolean entered = e.getTransitionType() == ActivityTransition.ACTIVITY_TRANSITION_ENTER;
                if (entered) rememberStart(ctx);
                if (entered && !RideService.running) notifyRideStart(ctx);
                if (!entered && RideService.running) notifyRideOver(ctx);
            }
        }
    }

    /** Activity recognition is forgotten on reboot: register again if the passenger turned it on. */
    public static class BootReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) && isOn(ctx)) register(ctx);
        }
    }
}
