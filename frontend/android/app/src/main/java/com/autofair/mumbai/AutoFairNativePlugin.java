package com.autofair.mumbai;

import android.Manifest;
import android.os.Build;
import android.telephony.SmsManager;

import com.getcapacitor.JSArray;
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
 * - sendSms: texts the SOS message straight to emergency contacts (works without mobile data)
 */
@CapacitorPlugin(
    name = "AutoFairNative",
    permissions = { @Permission(alias = "sms", strings = { Manifest.permission.SEND_SMS }) }
)
public class AutoFairNativePlugin extends Plugin {

    @PluginMethod
    public void sendSms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            requestPermissionForAlias("sms", call, "smsPermissionDone");
            return;
        }
        sendNow(call);
    }

    @PermissionCallback
    private void smsPermissionDone(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) sendNow(call);
        else call.reject("SMS permission denied", "PERMISSION_DENIED");
    }

    private void sendNow(PluginCall call) {
        try {
            JSArray numbers = call.getArray("numbers", new JSArray());
            String message = call.getString("message", "");
            SmsManager sms = Build.VERSION.SDK_INT >= 31
                ? getContext().getSystemService(SmsManager.class)
                : SmsManager.getDefault();
            ArrayList<String> parts = sms.divideMessage(message);
            for (int i = 0; i < numbers.length(); i++) {
                sms.sendMultipartTextMessage(numbers.getString(i), null, parts, null, null);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not send SMS: " + e.getMessage());
        }
    }
}
