import { v4 as uuidv4 } from 'uuid';
import { BANK_PROFILES, type BankProfile } from './bankProfiles';
import type { EventType, NativeMessage, SmsEvent } from './smsTypes';

const IGNORE_PATTERNS = [
  /\bOTP\b/i,
  /one time password/i,
  /verification code/i,
  /do not share/i,
  /is your (?:login|txn|transaction)?\s*(?:pin|otp|code)/i,
  /\boffer\b.*\bapply\b/i,
  /\bloan\b.*\bapproved\b/i,
  /\bcredit card\b.*\bapply\b/i,
  /\bsmart\s*statement\b/i,
  /\baccount\s+statement\b.*\bpassword\b/i,
];

const NEGATIVE_PATTERNS: Array<{ regex: RegExp; eventType: EventType }> = [
  { regex: /\b(?:reversed|reversal|refunded|refund)\b/i, eventType: 'REVERSED' },
  { regex: /\b(?:declined)\b/i, eventType: 'DECLINED' },
  { regex: /\b(?:failed|unsuccessful|could not be processed|insufficient\s+(?:funds|balance)|rejected)\b/i, eventType: 'FAILED' },
];

const PENDING_PATTERNS = [
  /\b(?:initiated|processing|in progress|pending)\b/i,
];

const BALANCE_ONLY_PATTERNS = [
  /\b(?:available|avail|clear)\s+bal(?:ance)?\b/i,
  /\bbal(?:ance)?\s+(?:in|of)\s+A\/c\b/i,
];

export function normalizeBody(body: string): string {
  return body.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n+/g, ' ').trim();
}

export function computeBodyHash(normalizedBody: string): string {
  // Deterministic 64-bit FNV-1a hex pair for fast sync hashing without crypto.subtle async overhead
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  const lower = normalizedBody.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    const c = lower.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function cleanCounterparty(raw?: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.trim().replace(/\s+/g, ' ');
  // Case-sensitive honorific strip so store names like "MR DIY" stay intact
  cleaned = cleaned.replace(/^(?:Mr\.?|Mrs\.?|Ms\.?|Shri)\s+/, '').trim();
  return cleaned || undefined;
}

function parseAmount(raw?: string): number | undefined {
  if (!raw) return undefined;
  const num = parseFloat(raw.replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function parseSmsDate(raw?: string, fallbackTimestamp?: number): number | undefined {
  if (!raw) return fallbackTimestamp;
  const trimmed = raw.trim();
  // Match DD-Mon-YY (e.g. 28-Nov-26)
  const monMatch = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/);
  if (monMatch) {
    const months: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    };
    const day = parseInt(monMatch[1], 10);
    const mon = months[monMatch[2].toLowerCase()];
    let year = parseInt(monMatch[3], 10);
    if (year < 100) year += 2000;
    if (mon !== undefined) {
      const d = new Date(year, mon, day);
      if (fallbackTimestamp) {
        const fb = new Date(fallbackTimestamp);
        if (
          fb.getFullYear() === d.getFullYear() &&
          fb.getMonth() === d.getMonth() &&
          fb.getDate() === d.getDate()
        ) {
          return fallbackTimestamp;
        }
      }
      return d.getTime();
    }
  }
  // Match DD/MM/YY or DD-MM-YY
  const slashMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1], 10);
    const mon = parseInt(slashMatch[2], 10) - 1;
    let year = parseInt(slashMatch[3], 10);
    if (year < 100) year += 2000;
    const d = new Date(year, mon, day);
    if (fallbackTimestamp) {
      const fb = new Date(fallbackTimestamp);
      if (
        fb.getFullYear() === d.getFullYear() &&
        fb.getMonth() === d.getMonth() &&
        fb.getDate() === d.getDate()
      ) {
        return fallbackTimestamp;
      }
    }
    return d.getTime();
  }
  return fallbackTimestamp;
}

function matchBankProfile(sender: string, normalizedBody: string): BankProfile | undefined {
  const bySender = BANK_PROFILES.find((p) => p.senderPatterns.some((re) => re.test(sender)));
  if (bySender) return bySender;
  return BANK_PROFILES.find((p) => p.bodyPatterns?.some((re) => re.test(normalizedBody)));
}

function extractRefId(normalizedBody: string): string | undefined {
  const match =
    normalizedBody.match(/(?:RRN|UTR|UPI\s+(?:transaction\s+)?reference\s+no\.?|Ref(?:\s*No)?)\s*:?\s*(\d{8,20})/i) ||
    normalizedBody.match(/\(UPI\s+(\d{8,20})\)/i);
  return match?.[1];
}

function extractAmountFallback(normalizedBody: string): number | undefined {
  const match = normalizedBody.match(/(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  return parseAmount(match?.[1]);
}

function extractSuffixFallback(normalizedBody: string): string | undefined {
  const match = normalizedBody.match(/(?:A\/c|A\/C|Account)\s*(?:no\.?\s*)?([X*\d]{3,10})/i);
  return match?.[1];
}

function extractBalanceAfter(normalizedBody: string): number | undefined {
  const match = normalizedBody.match(/(?:bal(?:ance)?|avbl\s*bal)\s*(?:is|:)?\s*(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
  return parseAmount(match?.[1]);
}

export function parseSmsMessage(msg: NativeMessage): SmsEvent {
  const now = Date.now();
  const normalized = normalizeBody(msg.body);
  const bodyHash = computeBodyHash(normalized);
  const bank = matchBankProfile(msg.sender, normalized);

  const baseEvent: SmsEvent = {
    id: uuidv4(),
    bodyHash,
    sender: msg.sender,
    receivedAt: msg.timestamp || now,
    subscriptionId: msg.subscriptionId,
    bankId: bank?.id,
    eventType: 'UNKNOWN',
    parsedAt: now,
  };

  // 1. IGNORE precedence (OTP / promo / marketing) — never store body
  if (IGNORE_PATTERNS.some((re) => re.test(normalized))) {
    return {
      ...baseEvent,
      eventType: 'IGNORE',
    };
  }

  // 2. Negative signals first (failed / declined / reversed)
  for (const neg of NEGATIVE_PATTERNS) {
    if (neg.regex.test(normalized)) {
      return {
        ...baseEvent,
        eventType: neg.eventType,
        amount: extractAmountFallback(normalized),
        accountSuffix: extractSuffixFallback(normalized),
        refId: extractRefId(normalized),
        occurredAt: msg.timestamp || now,
      };
    }
  }

  // 3. Pending/initiated signals
  if (PENDING_PATTERNS.some((re) => re.test(normalized)) && !/\b(?:debited|credited|sent|paid|successful)\b/i.test(normalized)) {
    return {
      ...baseEvent,
      eventType: 'PENDING',
      amount: extractAmountFallback(normalized),
      accountSuffix: extractSuffixFallback(normalized),
      refId: extractRefId(normalized),
      occurredAt: msg.timestamp || now,
    };
  }

  // 4. Bank template matching (first match wins)
  if (bank) {
    for (const tpl of bank.templates) {
      const m = normalized.match(tpl.regex);
      if (m) {
        const groups = m.groups ?? {};
        const amount = parseAmount(groups.amount);
        const counterparty = cleanCounterparty(groups.counterparty) ?? tpl.defaultCounterparty;
        const occurredAt = parseSmsDate(groups.date, msg.timestamp || now);

        return {
          ...baseEvent,
          templateId: tpl.id,
          eventType: tpl.eventType,
          amount,
          direction: tpl.direction,
          accountSuffix: groups.suffix?.trim(),
          refId: groups.refId?.trim() || extractRefId(normalized),
          counterparty,
          balanceAfter: extractBalanceAfter(normalized),
          occurredAt,
        };
      }
    }
  }

  // 5. Balance-only check (no debit/credit confirmation matched)
  if (
    BALANCE_ONLY_PATTERNS.some((re) => re.test(normalized)) &&
    !/\b(?:debited|credited|sent|paid|received)\b/i.test(normalized)
  ) {
    return {
      ...baseEvent,
      eventType: 'BALANCE_ONLY',
      accountSuffix: extractSuffixFallback(normalized),
      balanceAfter: extractBalanceAfter(normalized) ?? extractAmountFallback(normalized),
      occurredAt: msg.timestamp || now,
    };
  }

  // 6. Generic fallback at UNKNOWN (rawBody intentionally omitted)
  const genericAmount = extractAmountFallback(normalized);
  let genericDirection: 'DEBIT' | 'CREDIT' | undefined;
  if (/\b(?:debited|sent|paid|spent|withdrawn)\b/i.test(normalized)) {
    genericDirection = 'DEBIT';
  } else if (/\b(?:credited|received|deposited)\b/i.test(normalized)) {
    genericDirection = 'CREDIT';
  }

  return {
    ...baseEvent,
    eventType: 'UNKNOWN',
    amount: genericAmount,
    direction: genericDirection,
    accountSuffix: extractSuffixFallback(normalized),
    refId: extractRefId(normalized),
    balanceAfter: extractBalanceAfter(normalized),
    occurredAt: msg.timestamp || now,
  };
}
