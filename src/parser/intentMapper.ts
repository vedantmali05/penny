import type { Account, MutationType } from '../types';
import type { ParsedExpression } from './evaluator';

export interface MutationIntent {
  amount: number;
  rawExpression?: string;
  label: string;
  accountId: string | null;
  mutationType: MutationType;
  metadata?: {
    tagAccountName?: string;
  };
}

/**
 * Calculates Dice coefficient similarity score between two strings (0.0 to 1.0).
 */
export function calculateDiceCoefficient(str1: string, str2: string): number {
  const s1 = str1.toLowerCase().trim();
  const s2 = str2.toLowerCase().trim();
  if (s1 === s2) return 1.0;
  if (s1.length < 2 || s2.length < 2) return 0.0;

  const bigrams1 = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i++) {
    const bigram = s1.substring(i, i + 2);
    bigrams1.set(bigram, (bigrams1.get(bigram) || 0) + 1);
  }

  let intersectionSize = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bigram = s2.substring(i, i + 2);
    const count = bigrams1.get(bigram) || 0;
    if (count > 0) {
      bigrams1.set(bigram, count - 1);
      intersectionSize++;
    }
  }

  return (2.0 * intersectionSize) / (s1.length + s2.length - 2);
}

/**
 * Finds the best matching account for a given account tag.
 * Priority: Exact match > Prefix match > Dice score >= 0.7 > Default account.
 */
export function matchAccount(
  accountTag: string | undefined,
  accounts: Account[]
): Account | null {
  const activeAccounts = accounts.filter((a) => !a.isDeleted);
  if (activeAccounts.length === 0) return null;

  const defaultAccount = activeAccounts.find((a) => a.isDefault) || activeAccounts[0] || null;

  if (!accountTag) {
    return defaultAccount;
  }

  const tagLower = accountTag.toLowerCase().trim();

  // 1. Exact match (case-insensitive)
  const exactMatch = activeAccounts.find((a) => a.name.toLowerCase().trim() === tagLower);
  if (exactMatch) return exactMatch;

  // 2. Prefix match (e.g., tag "hdfc" matches "HDFC Bank")
  const prefixMatch = activeAccounts.find(
    (a) => a.name.toLowerCase().trim().startsWith(tagLower) || tagLower.startsWith(a.name.toLowerCase().trim())
  );
  if (prefixMatch) return prefixMatch;

  // 3. Dice coefficient >= 0.7
  let bestScore = 0;
  let bestAccount: Account | null = null;
  for (const acc of activeAccounts) {
    const score = calculateDiceCoefficient(tagLower, acc.name);
    if (score >= 0.7 && score > bestScore) {
      bestScore = score;
      bestAccount = acc;
    }
  }

  if (bestAccount) return bestAccount;

  // Fallback to default account
  return defaultAccount;
}

/**
 * Converts a ParsedExpression and user parameters into a typed MutationIntent object.
 */
export function buildMutationIntent(
  parsed: ParsedExpression,
  accounts: Account[],
  mutationType: MutationType
): MutationIntent {
  const matchedAcc = matchAccount(parsed.accountTag, accounts);
  const accountId = mutationType === 'RECORD_ONLY' ? (matchedAcc?.id || null) : (matchedAcc?.id || null);

  return {
    amount: parsed.amount,
    rawExpression: parsed.rawExpression,
    label: parsed.label,
    accountId,
    mutationType,
    metadata: parsed.accountTag ? { tagAccountName: parsed.accountTag } : undefined,
  };
}
