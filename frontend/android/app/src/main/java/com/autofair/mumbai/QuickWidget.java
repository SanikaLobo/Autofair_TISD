package com.autofair.mumbai;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

/** Home-screen widget: three big buttons that open the app on the right screen. Nothing runs in the background. */
public class QuickWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context ctx, AppWidgetManager manager, int[] ids) {
        RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.widget_quick);
        views.setOnClickPendingIntent(R.id.widget_plate, open(ctx, "plate", 101));
        views.setOnClickPendingIntent(R.id.widget_fare, open(ctx, "fare", 102));
        views.setOnClickPendingIntent(R.id.widget_sos, open(ctx, "sos", 103)); // still a 5-second countdown
        for (int id : ids) manager.updateAppWidget(id, views);
    }

    private static PendingIntent open(Context ctx, String action, int requestCode) {
        return PendingIntent.getActivity(ctx, requestCode, AutoFairNativePlugin.appIntent(ctx, action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
