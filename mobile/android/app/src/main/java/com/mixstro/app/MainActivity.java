package com.mixstro.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Mixstro's own plugin (MixstroAndroidPlugin.java) has to be registered before the bridge starts.
        registerPlugin(MixstroAndroidPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
