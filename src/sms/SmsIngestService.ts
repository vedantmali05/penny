import { Capacitor } from '@capacitor/core';
import { db } from '../db/db';
import type { Account } from '../types';
import { DEFAULT_ALLOWLIST_SENDERS } from './bankProfiles';
import { SmsCapturePlugin } from './SmsCapturePlugin';
import { correlateAndPersistEvent, purgeExpiredSmsData } from './SmsCorrelator';
import { parseSmsMessage } from './SmsParser';

let isDraining = false;
let listenerInitialized = false;

export const SmsIngestService = {
  async drain(accounts: Account[]): Promise<number> {
    if (!Capacitor.isNativePlatform() || isDraining) return 0;
    isDraining = true;
    let processedCount = 0;

    try {
      const { messages } = await SmsCapturePlugin.getPending({ limit: 50 });
      if (!messages || messages.length === 0) return 0;

      const ackIds: string[] = [];
      for (const msg of messages) {
        const parsed = parseSmsMessage(msg);
        await correlateAndPersistEvent(parsed, accounts);
        ackIds.push(msg.id);
        processedCount++;
      }

      if (ackIds.length > 0) {
        await SmsCapturePlugin.ack({ ids: ackIds });
      }
    } catch (err) {
      console.warn('[SMS] Drain failed:', err);
    } finally {
      isDraining = false;
    }

    return processedCount;
  },

  async scanRecent(accounts: Account[], hours = 72): Promise<{ scanned: number; added: number }> {
    if (!Capacitor.isNativePlatform()) return { scanned: 0, added: 0 };

    const { messages } = await SmsCapturePlugin.scanRecent({ limit: 50, hours });
    if (!messages || messages.length === 0) return { scanned: 0, added: 0 };

    let added = 0;
    // Process oldest-first so correlation order matches arrival order
    const ordered = [...messages].sort((a, b) => a.timestamp - b.timestamp);

    for (const msg of ordered) {
      const parsed = parseSmsMessage(msg);
      if (parsed.eventType === 'IGNORE') continue;

      // Skip if exact bodyHash already seen at any time
      const existingByHash = await db.smsEvents.where('bodyHash').equals(parsed.bodyHash).first();
      if (existingByHash) continue;

      // Skip if refId already has a candidate (e.g. already approved, rejected, or staged)
      if (parsed.refId) {
        const existingCandidate = await db.smsCandidates.where('refId').equals(parsed.refId).first();
        if (existingCandidate) continue;
      }

      const res = await correlateAndPersistEvent(parsed, accounts);
      if (res.action === 'CREATED' || res.action === 'UPDATED') {
        added++;
      }
    }

    return { scanned: messages.length, added };
  },
};

export async function initSmsCapture(accounts: Account[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await purgeExpiredSmsData();
    const smsPerm = await SmsCapturePlugin.checkPermission();
    const notifPerm = await SmsCapturePlugin.checkNotificationPermission();

    if (smsPerm.granted) {
      await SmsCapturePlugin.setAllowlist({ senders: DEFAULT_ALLOWLIST_SENDERS });
    }

    if (smsPerm.granted || notifPerm.granted) {
      await SmsIngestService.drain(accounts);
    }

    if (!listenerInitialized) {
      listenerInitialized = true;
      await SmsCapturePlugin.addListener('smsQueued', async () => {
        await SmsIngestService.drain(accounts);
      });
    }
  } catch (err) {
    console.warn('[SMS] Init failed:', err);
  }
}
