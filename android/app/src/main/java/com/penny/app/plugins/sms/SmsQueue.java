package com.penny.app.plugins.sms;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class SmsQueue {
    private static final String PREFS_NAME = "penny_sms_queue_private";
    private static final String KEY_QUEUE = "pending_messages";
    private static final String KEY_ALLOWLIST = "allowlist_senders";
    private static final String KEY_SMS_ENABLED = "sms_capture_enabled";
    private static final int MAX_QUEUE_SIZE = 200;

    private static final List<String> DEFAULT_ALLOWLIST = Arrays.asList(
        "BOM", "MAHABK", "BMBANK", "BOMBNK", "MAHBNK", "HDFCBK", "HDFC"
    );

    private SmsQueue() {}

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static synchronized void setAllowlist(Context context, List<String> senders) {
        JSONArray arr = new JSONArray();
        for (String s : senders) {
            if (s != null && !s.trim().isEmpty()) {
                arr.put(s.trim().toUpperCase());
            }
        }
        prefs(context).edit().putString(KEY_ALLOWLIST, arr.toString()).apply();
    }

    public static synchronized List<String> getAllowlist(Context context) {
        String raw = prefs(context).getString(KEY_ALLOWLIST, null);
        if (raw == null || raw.isEmpty()) {
            return DEFAULT_ALLOWLIST;
        }
        List<String> result = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                result.add(arr.getString(i));
            }
        } catch (JSONException ignored) {
            return DEFAULT_ALLOWLIST;
        }
        return result.isEmpty() ? DEFAULT_ALLOWLIST : result;
    }

    public static boolean isAllowlisted(Context context, String sender) {
        if (sender == null || sender.trim().isEmpty()) return false;
        String upperSender = sender.trim().toUpperCase();
        for (String allowed : getAllowlist(context)) {
            if (upperSender.contains(allowed.toUpperCase())) {
                return true;
            }
        }
        return false;
    }

    public static boolean isBankMessage(Context context, String sender, String body) {
        if (isAllowlisted(context, sender)) return true;
        if (body == null) return false;
        String lower = body.toLowerCase();
        return lower.contains("bank of maharashtra") || lower.contains("hdfc bank");
    }

    public static synchronized void enqueue(Context context, String sender, String body, long timestamp, int subscriptionId) {
        JSONArray arr = loadQueueArray(context);
        JSONObject item = new JSONObject();
        try {
            item.put("id", UUID.randomUUID().toString());
            item.put("sender", sender);
            item.put("body", body);
            item.put("timestamp", timestamp);
            if (subscriptionId >= 0) {
                item.put("subscriptionId", subscriptionId);
            }
            arr.put(item);

            // Ring-buffer cap: drop oldest entries if over MAX_QUEUE_SIZE
            if (arr.length() > MAX_QUEUE_SIZE) {
                JSONArray trimmed = new JSONArray();
                int start = arr.length() - MAX_QUEUE_SIZE;
                for (int i = start; i < arr.length(); i++) {
                    trimmed.put(arr.get(i));
                }
                arr = trimmed;
            }
            prefs(context).edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (JSONException ignored) {
        }
    }

    public static synchronized List<JSONObject> getPending(Context context, int limit) {
        JSONArray arr = loadQueueArray(context);
        int max = Math.min(arr.length(), Math.max(1, limit));
        List<JSONObject> list = new ArrayList<>(max);
        for (int i = 0; i < max; i++) {
            JSONObject obj = arr.optJSONObject(i);
            if (obj != null) {
                list.add(obj);
            }
        }
        return list;
    }

    public static synchronized void ack(Context context, List<String> ids) {
        if (ids == null || ids.isEmpty()) return;
        Set<String> idSet = new HashSet<>(ids);
        JSONArray arr = loadQueueArray(context);
        JSONArray remaining = new JSONArray();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject obj = arr.optJSONObject(i);
            if (obj != null && !idSet.contains(obj.optString("id"))) {
                remaining.put(obj);
            }
        }
        prefs(context).edit().putString(KEY_QUEUE, remaining.toString()).apply();
    }

    public static synchronized void clearQueue(Context context) {
        prefs(context).edit().remove(KEY_QUEUE).apply();
    }

    public static synchronized boolean isSmsEnabled(Context context) {
        return prefs(context).getBoolean(KEY_SMS_ENABLED, false);
    }

    public static synchronized void setSmsEnabled(Context context, boolean enabled) {
        prefs(context).edit().putBoolean(KEY_SMS_ENABLED, enabled).apply();
    }

    private static JSONArray loadQueueArray(Context context) {
        String raw = prefs(context).getString(KEY_QUEUE, "[]");
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }
}
