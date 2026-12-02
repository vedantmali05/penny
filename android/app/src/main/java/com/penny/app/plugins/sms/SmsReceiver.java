package com.penny.app.plugins.sms;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import android.util.Log;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class SmsReceiver extends BroadcastReceiver {
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }
        if (!SmsQueue.isSmsEnabled(context)) {
            return;
        }

        final PendingResult pendingResult = goAsync();
        final Context appContext = context.getApplicationContext();

        EXECUTOR.execute(() -> {
            try {
                SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
                if (messages == null || messages.length == 0) {
                    return;
                }

                int subscriptionId = -1;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
                    subscriptionId = intent.getIntExtra("subscription", -1);
                    if (subscriptionId < 0) {
                        subscriptionId = intent.getIntExtra("android.telephony.extra.SUBSCRIPTION_INDEX", -1);
                    }
                }

                // Concatenate multipart SMS grouped by originating sender
                Map<String, StringBuilder> groupedBodies = new LinkedHashMap<>();
                Map<String, Long> groupedTimestamps = new LinkedHashMap<>();

                for (SmsMessage sms : messages) {
                    if (sms == null) continue;
                    String sender = sms.getOriginatingAddress();
                    if (sender == null || sender.trim().isEmpty()) continue;
                    String bodyPart = sms.getMessageBody();
                    if (bodyPart == null) continue;

                    groupedBodies.computeIfAbsent(sender, k -> new StringBuilder()).append(bodyPart);
                    groupedTimestamps.putIfAbsent(sender, sms.getTimestampMillis());
                }

                boolean queuedAny = false;
                for (Map.Entry<String, StringBuilder> entry : groupedBodies.entrySet()) {
                    String sender = entry.getKey();
                    String fullBody = entry.getValue().toString();
                    boolean match = SmsQueue.isBankMessage(appContext, sender, fullBody);
                    Log.i("SmsReceiver", "Incoming SMS sender=" + sender + " matched=" + match);
                    if (!match) {
                        continue;
                    }
                    long ts = groupedTimestamps.getOrDefault(sender, System.currentTimeMillis());
                    SmsQueue.enqueue(appContext, sender, fullBody, ts, subscriptionId);
                    queuedAny = true;
                }

                if (queuedAny) {
                    SmsCapturePlugin.notifySmsQueued();
                }
            } finally {
                pendingResult.finish();
            }
        });
    }
}
