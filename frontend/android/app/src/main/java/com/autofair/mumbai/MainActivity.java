package com.autofair.mumbai;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AutoFairNativePlugin.class); // our own native code (SMS, ride tracking, widget)
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
