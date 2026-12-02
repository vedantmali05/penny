package com.penny.app.plugins.sms;

import android.Manifest;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;
import android.provider.Telephony;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "SmsCapture",
    permissions = {
        @Permission(strings = { Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS }, alias = "sms")
    }
)
public class SmsCapturePlugin extends Plugin {
    private static WeakReference<SmsCapturePlugin> activeInstance = new WeakReference<>(null);

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    public static void notifySmsQueued() {
        SmsCapturePlugin instance = activeInstance.get();
        if (instance != null) {
            instance.notifyListeners("smsQueued", new JSObject());
        }
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        boolean granted = getPermissionState("sms") == PermissionState.GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        boolean granted = getPermissionState("sms") == PermissionState.GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void setAllowlist(PluginCall call) {
        JSArray arr = call.getArray("senders");
        List<String> senders = new ArrayList<>();
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                try {
                    senders.add(arr.getString(i));
                } catch (JSONException ignored) {
                }
            }
        }
        SmsQueue.setAllowlist(getContext(), senders);
        call.resolve();
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        BankNotificationListener.scanActiveIfConnected();
        int limit = call.getInt("limit", 50);
        List<JSONObject> pending = SmsQueue.getPending(getContext(), limit);
        JSArray arr = new JSArray();
        for (JSONObject item : pending) {
            arr.put(item);
        }
        JSObject ret = new JSObject();
        ret.put("messages", arr);
        call.resolve(ret);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        JSArray arr = call.getArray("ids");
        List<String> ids = new ArrayList<>();
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                try {
                    ids.add(arr.getString(i));
                } catch (JSONException ignored) {
                }
            }
        }
        SmsQueue.ack(getContext(), ids);
        call.resolve();
    }

    @PluginMethod
    public void clearQueue(PluginCall call) {
        SmsQueue.clearQueue(getContext());
        call.resolve();
    }

    @PluginMethod
    public void scanRecent(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("SMS permission not granted");
            return;
        }
        int limit = call.getInt("limit", 50);
        int hours = call.getInt("hours", 72);
        long minTimestamp = System.currentTimeMillis() - (hours * 3600L * 1000L);

        JSArray arr = new JSArray();
        Uri inboxUri = Telephony.Sms.Inbox.CONTENT_URI;
        String[] projection = new String[] { "_id", "address", "body", "date" };
        String selection = "date >= ?";
        String[] selectionArgs = new String[] { String.valueOf(minTimestamp) };

        try (Cursor cursor = getContext().getContentResolver().query(
                inboxUri, projection, selection, selectionArgs, "date DESC")) {
            if (cursor != null) {
                int idxId = cursor.getColumnIndexOrThrow("_id");
                int idxAddr = cursor.getColumnIndexOrThrow("address");
                int idxBody = cursor.getColumnIndexOrThrow("body");
                int idxDate = cursor.getColumnIndexOrThrow("date");
                int count = 0;

                while (cursor.moveToNext() && count < limit) {
                    String sender = cursor.getString(idxAddr);
                    String body = cursor.getString(idxBody);
                    if (!SmsQueue.isBankMessage(getContext(), sender, body)) {
                        continue;
                    }
                    JSObject item = new JSObject();
                    item.put("id", "inbox-" + cursor.getString(idxId));
                    item.put("sender", sender != null ? sender : "");
                    item.put("body", body != null ? body : "");
                    item.put("timestamp", cursor.getLong(idxDate));
                    arr.put(item);
                    count++;
                }
            }
        } catch (Exception e) {
            call.reject("Failed to read SMS inbox: " + e.getMessage());
            return;
        }

        JSObject ret = new JSObject();
        ret.put("messages", arr);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkNotificationPermission(PluginCall call) {
        boolean granted = NotificationManagerCompat.getEnabledListenerPackages(getContext())
            .contains(getContext().getPackageName());
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void isSmsEnabled(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", SmsQueue.isSmsEnabled(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void setSmsEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        SmsQueue.setSmsEnabled(getContext(), enabled);
        call.resolve();
    }
}
