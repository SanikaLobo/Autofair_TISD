package com.autofair.mumbai;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AutoFairNativePlugin.class); // our own native code (SMS, ride tracking, widget)
        showOverLockScreenForSos(getIntent());
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        showOverLockScreenForSos(intent);
        super.onNewIntent(intent);
    }

    /** Only the SOS countdown may appear over the lock screen (so it can be cancelled without unlocking). */
    private void showOverLockScreenForSos(Intent intent) {
        boolean sos = intent != null && "sos".equals(intent.getStringExtra("autofair"));
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(sos);
            setTurnScreenOn(sos);
        }
    }
}
