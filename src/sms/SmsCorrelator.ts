import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/db';
import type { Account } from '../types';
import { resolveAccountId } from './SmsAccountResolver';
import type { CandidateState, SmsCandidate, SmsEvent } from './smsTypes';

const TWO_MINUTES_MS = 2 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function isConfirmation(eventType: SmsEvent['eventType']): boolean {
  return eventType === 'DEBIT_CONFIRMED' || eventType === 'CREDIT_CONFIRMED';
}

function isFailure(eventType: SmsEvent['eventType']): boolean {
  return eventType === 'FAILED' || eventType === 'DECLINED';
}

function isReversal(eventType: SmsEvent['eventType']): boolean {
  return eventType === 'REVERSED' || eventType === 'REFUND';
}

function normalizeCounterparty(cp?: string): string {
  return (cp || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export async function correlateAndPersistEvent(
  event: SmsEvent,
  accounts: Account[]
): Promise<{ action: 'DROPPED' | 'IGNORED' | 'EVENT_ONLY' | 'CREATED' | 'UPDATED'; candidateId?: string }> {
  // IGNORE: never store event or body
  if (event.eventType === 'IGNORE') {
    return { action: 'IGNORED' };
  }

  // R1: Same sender + bodyHash within 2 min -> carrier re-delivery, drop
  const recentSameHash = await db.smsEvents
    .where('bodyHash')
    .equals(event.bodyHash)
    .filter(
      (e) =>
        e.sender.toUpperCase() === event.sender.toUpperCase() &&
        Math.abs(e.receivedAt - event.receivedAt) <= TWO_MINUTES_MS
    )
    .first();

  if (recentSameHash) {
    return { action: 'DROPPED' };
  }

  // UNKNOWN from allowlisted sender: store minimal event only, no candidate
  if (event.eventType === 'UNKNOWN') {
    await db.smsEvents.add(event);
    return { action: 'EVENT_ONLY' };
  }

  // R5: BALANCE_ONLY: never a transaction. Attach to newest debit within 2 min if applicable
  if (event.eventType === 'BALANCE_ONLY') {
    const recentDebits = await db.smsCandidates
      .where('updatedAt')
      .aboveOrEqual(event.receivedAt - TWO_MINUTES_MS)
      .filter((c) => c.direction === 'DEBIT' && c.state !== 'FAILED')
      .toArray();

    const target = recentDebits.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (target) {
      event.candidateId = target.id;
      await db.smsEvents.add(event);
      await db.smsCandidates.update(target.id, {
        eventIds: [...target.eventIds, event.id],
        updatedAt: Date.now(),
      });
      return { action: 'UPDATED', candidateId: target.id };
    }

    await db.smsEvents.add(event);
    return { action: 'EVENT_ONLY' };
  }

  const resolvedAccountId = await resolveAccountId(event, accounts);
  const senderKey = (event.bankId || event.sender).toUpperCase();

  // R2: Strong key match by refId (RRN/UTR) within same sender/bank
  if (event.refId) {
    const existingByRef = await db.smsCandidates
      .where('refId')
      .equals(event.refId)
      .filter(
        (c) =>
          !c.senderId ||
          c.senderId.toUpperCase() === senderKey ||
          (!!event.accountSuffix && c.accountSuffix === event.accountSuffix)
      )
      .first();

    if (existingByRef) {
      return await mergeIntoExistingCandidate(existingByRef, event, resolvedAccountId);
    }
  }

  // R3: Guarded fuzzy match when no refId is present (within 10 min, lifecycle-compatible)
  if (!event.refId && event.amount !== undefined && event.direction) {
    const normCp = normalizeCounterparty(event.counterparty);
    const windowStart = (event.occurredAt || event.receivedAt) - TEN_MINUTES_MS;
    const windowEnd = (event.occurredAt || event.receivedAt) + TEN_MINUTES_MS;

    const nearby = await db.smsCandidates
      .filter(
        (c) =>
          c.amount === event.amount &&
          c.direction === event.direction &&
          c.occurredAt >= windowStart &&
          c.occurredAt <= windowEnd &&
          (!event.accountSuffix || !c.accountSuffix || c.accountSuffix === event.accountSuffix) &&
          (!normCp || !c.counterparty || normalizeCounterparty(c.counterparty) === normCp) &&
          c.state === 'PENDING'
      )
      .first();

    if (nearby) {
      return await mergeIntoExistingCandidate(nearby, event, resolvedAccountId);
    }
  }

  // R4: Check for possible duplicate (two distinct debits with same amount & suffix within 10 min)
  const flags: string[] = [];
  let duplicateOf: string | undefined;
  if (isConfirmation(event.eventType) && event.amount !== undefined) {
    const occurred = event.occurredAt || event.receivedAt;
    const possibleDup = await db.smsCandidates
      .filter(
        (c) =>
          c.amount === event.amount &&
          c.direction === (event.direction || 'DEBIT') &&
          c.state !== 'FAILED' &&
          c.state !== 'REJECTED' &&
          Math.abs(c.occurredAt - occurred) <= TEN_MINUTES_MS &&
          (!event.accountSuffix || !c.accountSuffix || c.accountSuffix === event.accountSuffix) &&
          (!event.refId || !c.refId || c.refId !== event.refId)
      )
      .first();

    if (possibleDup) {
      flags.push('possible_duplicate');
      duplicateOf = possibleDup.id;
    }
  }

  // Create new candidate
  const state: CandidateState = isFailure(event.eventType)
    ? 'FAILED'
    : isReversal(event.eventType)
      ? 'REVERSED'
      : event.eventType === 'PENDING' || event.eventType === 'INITIATED'
        ? 'PENDING'
        : 'READY';

  if (isReversal(event.eventType)) {
    flags.push('needs_attention');
  }

  const candidateId = uuidv4();
  const candidate: SmsCandidate = {
    id: candidateId,
    state,
    amount: event.amount ?? 0,
    direction: event.direction ?? (event.eventType === 'CREDIT_CONFIRMED' ? 'CREDIT' : 'DEBIT'),
    counterparty: event.counterparty || (isFailure(event.eventType) ? 'Failed Transaction' : undefined),
    refId: event.refId,
    occurredAt: event.occurredAt || event.receivedAt,
    accountId: resolvedAccountId,
    senderId: senderKey,
    accountSuffix: event.accountSuffix,
    confidence: event.templateId && event.refId && resolvedAccountId ? 'HIGH' : 'LOW',
    eventIds: [event.id],
    duplicateOf,
    flags,
    updatedAt: Date.now(),
  };

  event.candidateId = candidateId;
  await db.transaction('rw', db.smsEvents, db.smsCandidates, async () => {
    await db.smsEvents.add(event);
    await db.smsCandidates.add(candidate);
  });

  return { action: 'CREATED', candidateId };
}

async function mergeIntoExistingCandidate(
  existing: SmsCandidate,
  event: SmsEvent,
  resolvedAccountId?: string
): Promise<{ action: 'UPDATED' | 'CREATED'; candidateId: string }> {
  // Delayed reversal/refund on an already approved transaction -> create needs_attention item
  if (existing.state === 'APPROVED' && isReversal(event.eventType)) {
    const attentionId = uuidv4();
    const attentionCandidate: SmsCandidate = {
      id: attentionId,
      state: 'REVERSED',
      amount: event.amount ?? existing.amount,
      direction: 'CREDIT',
      counterparty: event.counterparty || existing.counterparty,
      refId: event.refId,
      occurredAt: event.occurredAt || event.receivedAt,
      accountId: resolvedAccountId || existing.accountId,
      senderId: existing.senderId,
      accountSuffix: event.accountSuffix || existing.accountSuffix,
      confidence: 'HIGH',
      eventIds: [event.id],
      flags: ['needs_attention'],
      transactionId: existing.transactionId,
      updatedAt: Date.now(),
    };
    event.candidateId = attentionId;
    await db.transaction('rw', db.smsEvents, db.smsCandidates, async () => {
      await db.smsEvents.add(event);
      await db.smsCandidates.add(attentionCandidate);
    });
    return { action: 'CREATED', candidateId: attentionId };
  }

  let nextState = existing.state;
  const nextFlags = [...existing.flags];

  if (existing.state === 'PENDING') {
    if (isConfirmation(event.eventType)) nextState = 'READY';
    else if (isFailure(event.eventType)) nextState = 'FAILED';
    else if (isReversal(event.eventType)) {
      nextState = 'REVERSED';
      if (!nextFlags.includes('needs_attention')) nextFlags.push('needs_attention');
    }
  } else if (existing.state === 'READY' && isReversal(event.eventType)) {
    nextState = 'REVERSED';
    if (!nextFlags.includes('needs_attention')) nextFlags.push('needs_attention');
  } else if (existing.state === 'READY' && isFailure(event.eventType)) {
    nextState = 'FAILED';
  }

  event.candidateId = existing.id;
  await db.transaction('rw', db.smsEvents, db.smsCandidates, async () => {
    await db.smsEvents.add(event);
    await db.smsCandidates.update(existing.id, {
      state: nextState,
      accountId: existing.accountId || resolvedAccountId,
      counterparty: event.counterparty || existing.counterparty,
      amount: existing.amount || event.amount || 0,
      eventIds: [...existing.eventIds, event.id],
      flags: nextFlags,
      updatedAt: Date.now(),
    });
  });

  return { action: 'UPDATED', candidateId: existing.id };
}

export async function purgeExpiredSmsData(): Promise<number> {
  const cutoff = Date.now() - NINETY_DAYS_MS;
  const terminalStates: CandidateState[] = ['APPROVED', 'REJECTED', 'DISMISSED', 'FAILED', 'REVERSED', 'DUPLICATE'];

  const expiredCandidates = await db.smsCandidates
    .filter((c) => terminalStates.includes(c.state) && c.updatedAt < cutoff)
    .toArray();

  const expiredEvents = await db.smsEvents
    .where('receivedAt')
    .below(cutoff)
    .toArray();

  if (expiredCandidates.length === 0 && expiredEvents.length === 0) return 0;

  await db.transaction('rw', db.smsCandidates, db.smsEvents, async () => {
    if (expiredCandidates.length > 0) {
      await db.smsCandidates.bulkDelete(expiredCandidates.map((c) => c.id));
    }
    if (expiredEvents.length > 0) {
      await db.smsEvents.bulkDelete(expiredEvents.map((e) => e.id));
    }
  });

  return expiredCandidates.length + expiredEvents.length;
}

export async function clearAllSmsData(): Promise<void> {
  await db.transaction('rw', db.smsEvents, db.smsCandidates, db.smsAccountMap, async () => {
    await db.smsEvents.clear();
    await db.smsCandidates.clear();
    await db.smsAccountMap.clear();
  });
}
