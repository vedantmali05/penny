package com.penny.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.penny.app.plugins.security.AppLockPlugin;
import com.penny.app.plugins.sms.SmsCapturePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmsCapturePlugin.class);
        registerPlugin(AppLockPlugin.class);
        super.onCreate(savedInstanceState);
        AppLockPlugin.applyScreenPrivacy(this, AppLockPlugin.isScreenPrivacyEnabled(this));
    }
}
