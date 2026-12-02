package com.penny.app.plugins.sms;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import java.lang.ref.WeakReference;

public class BankNotificationListener extends NotificationListenerService {
    private static final String GMAIL_PACKAGE = "com.google.android.gm";
    private static WeakReference<BankNotificationListener> activeInstance = new WeakReference<>(null);

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        activeInstance = new WeakReference<>(this);
        scanActive();
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        activeInstance = new WeakReference<>(null);
    }

    public static void scanActiveIfConnected() {
        BankNotificationListener instance = activeInstance.get();
        if (instance != null) {
            instance.scanActive();
        }
    }

    public void scanActive() {
        try {
            StatusBarNotification[] active = getActiveNotifications();
            if (active == null) return;
            for (StatusBarNotification sbn : active) {
                processNotification(sbn);
            }
        } catch (Exception e) {
            Log.w("BankNotifListener", "scanActive failed: " + e.getMessage());
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        processNotification(sbn);
    }

    private void processNotification(StatusBarNotification sbn) {
        if (sbn == null) return;
        if (!GMAIL_PACKAGE.equals(sbn.getPackageName())) return;

        Notification notification = sbn.getNotification();
        if (notification == null) return;

        // Skip Android group summary notifications to avoid duplicate/aggregate reads
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) {
            return;
        }

        Bundle extras = notification.extras;
        if (extras == null) return;

        String title = charSeqToString(extras.getCharSequence(Notification.EXTRA_TITLE));
        String text = charSeqToString(extras.getCharSequence(Notification.EXTRA_TEXT));
        String bigText = charSeqToString(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));

        StringBuilder bodyBuilder = new StringBuilder();
        if (!text.isEmpty()) bodyBuilder.append(text);
        if (!bigText.isEmpty() && !bigText.equals(text)) {
            if (bodyBuilder.length() > 0) bodyBuilder.append("\n");
            bodyBuilder.append(bigText);
        }

        CharSequence[] textLines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        if (textLines != null && textLines.length > 0 && bodyBuilder.length() == 0) {
            for (CharSequence line : textLines) {
                String s = charSeqToString(line);
                if (!s.isEmpty()) {
                    if (bodyBuilder.length() > 0) bodyBuilder.append("\n");
                    bodyBuilder.append(s);
                }
            }
        }

        String fullBody = bodyBuilder.toString().trim();
        if (fullBody.isEmpty()) return;

        if (!isBankEmailNotification(title, fullBody)) {
            return;
        }

        String sender = title.isEmpty() ? "GMAIL-BANK" : title;
        Log.i("BankNotifListener", "Captured Gmail bank notification from=" + sender);

        long ts = sbn.getPostTime() > 0 ? sbn.getPostTime() : System.currentTimeMillis();
        SmsQueue.enqueue(getApplicationContext(), sender, fullBody, ts, -1);
        SmsCapturePlugin.notifySmsQueued();
    }

    private static boolean isBankEmailNotification(String title, String body) {
        String combined = (title + " " + body).toLowerCase();
        return combined.contains("hdfc bank")
            || combined.contains("hdfcbank")
            || combined.contains("bank of maharashtra")
            || combined.contains("mahaalert");
    }

    private static String charSeqToString(CharSequence cs) {
        return cs == null ? "" : cs.toString().trim();
    }
}
