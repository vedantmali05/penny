package com.penny.app.plugins.security;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppLock")
public class AppLockPlugin extends Plugin {
    private static final String PREFS_NAME = "penny_security_prefs";
    private static final String KEY_SCREEN_PRIVACY = "screen_privacy";

    public static boolean isScreenPrivacyEnabled(Context context) {
        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_SCREEN_PRIVACY, true);
    }

    public static void applyScreenPrivacy(Activity activity, boolean enabled) {
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            if (enabled) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            }
        });
    }

    @PluginMethod
    public void isDeviceSecure(PluginCall call) {
        KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        boolean secure = km != null && km.isDeviceSecure();
        JSObject ret = new JSObject();
        ret.put("secure", secure);
        call.resolve(ret);
    }

    @PluginMethod
    public void authenticateDevice(PluginCall call) {
        KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) {
            JSObject ret = new JSObject();
            ret.put("authenticated", false);
            ret.put("reason", "no_device_credential");
            call.resolve(ret);
            return;
        }

        String title = call.getString("title", "Unlock Penny");
        String subtitle = call.getString("subtitle", "Verify your identity to access your finances");
        Intent intent = km.createConfirmDeviceCredentialIntent(title, subtitle);
        if (intent == null) {
            JSObject ret = new JSObject();
            ret.put("authenticated", false);
            call.resolve(ret);
            return;
        }
        startActivityForResult(call, intent, "handleCredentialResult");
    }

    @ActivityCallback
    private void handleCredentialResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        boolean ok = result.getResultCode() == Activity.RESULT_OK;
        JSObject ret = new JSObject();
        ret.put("authenticated", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void setScreenPrivacy(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        getContext().getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_SCREEN_PRIVACY, enabled)
            .apply();
        applyScreenPrivacy(getActivity(), enabled);
        call.resolve();
    }
}
