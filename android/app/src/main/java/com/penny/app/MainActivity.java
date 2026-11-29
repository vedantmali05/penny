package com.penny.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.penny.app.plugins.sms.SmsCapturePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmsCapturePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
