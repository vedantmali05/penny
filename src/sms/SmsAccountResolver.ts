import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/db';
import type { Account } from '../types';
import type { SmsAccountMap, SmsEvent } from './smsTypes';

function normalizeSuffix(suffix?: string): string | undefined {
  if (!suffix) return undefined;
  const cleaned = suffix.replace(/[^A-Z0-9]/gi, '').replace(/^X+/i, '').toUpperCase();
  return cleaned || undefined;
}

export async function resolveAccountId(
  event: SmsEvent,
  accounts: Account[]
): Promise<string | undefined> {
  const senderKey = (event.bankId || event.sender).toUpperCase();
  const suffixKey = normalizeSuffix(event.accountSuffix);

  const maps = await db.smsAccountMap.toArray();

  // 1. Exact sender + suffix match
  if (suffixKey) {
    const exact = maps.find(
      (m) =>
        m.senderId.toUpperCase() === senderKey &&
        normalizeSuffix(m.suffix) === suffixKey &&
        accounts.some((a) => a.id === m.accountId && !a.isDeleted)
    );
    if (exact) return exact.accountId;

    // Also try matching suffix directly in any mapping regardless of sender variation
    const bySuffix = maps.find(
      (m) =>
        normalizeSuffix(m.suffix) === suffixKey &&
        accounts.some((a) => a.id === m.accountId && !a.isDeleted)
    );
    if (bySuffix) return bySuffix.accountId;
  }

  // 2. Sender-only match (crucial for UPI Lite top-up which has no suffix)
  const bySenderOnly = maps.find(
    (m) =>
      m.senderId.toUpperCase() === senderKey &&
      !m.suffix &&
      accounts.some((a) => a.id === m.accountId && !a.isDeleted)
  );
  if (bySenderOnly) return bySenderOnly.accountId;

  // 3. Fallback: if suffix is absent and user has previously mapped this sender with a suffix,
  // and there is only 1 mapped account for this sender/bank, reuse it
  if (!suffixKey) {
    const senderMaps = maps.filter(
      (m) =>
        m.senderId.toUpperCase() === senderKey &&
        accounts.some((a) => a.id === m.accountId && !a.isDeleted)
    );
    const uniqueAccountIds = new Set(senderMaps.map((m) => m.accountId));
    if (uniqueAccountIds.size === 1) {
      return senderMaps[0].accountId;
    }
  }

  return undefined;
}

export async function saveAccountMapping(
  senderId: string,
  suffix: string | undefined,
  accountId: string
): Promise<SmsAccountMap> {
  const normalizedSender = senderId.toUpperCase();
  const normalizedSuffix = normalizeSuffix(suffix);

  const existing = (await db.smsAccountMap.toArray()).find(
    (m) =>
      m.senderId.toUpperCase() === normalizedSender &&
      normalizeSuffix(m.suffix) === normalizedSuffix
  );

  if (existing) {
    const updated: SmsAccountMap = { ...existing, accountId };
    await db.smsAccountMap.put(updated);
    return updated;
  }

  const created: SmsAccountMap = {
    id: uuidv4(),
    senderId: normalizedSender,
    suffix: normalizedSuffix,
    accountId,
  };
  await db.smsAccountMap.add(created);
  return created;
}
