import { v4 as uuidv4 } from 'uuid';
import { calculateDiceCoefficient } from '../parser/intentMapper';
import type { Transaction, ConflictCluster } from '../types';

/**
 * Heuristic pipeline for near-duplicate multi-device conflict detection.
 * Flags conflicts when:
 * 1. Time proximity |t1.timestamp - t2.timestamp| <= 180 minutes
 * 2. Fuzzy text similarity Dice score >= 0.70 (or exact label match)
 * 3. Same target account ID (or either is null)
 */
export function detectConflicts(
  incomingTransactions: Transaction[],
  localTransactions: Transaction[]
): ConflictCluster[] {
  const clusters: ConflictCluster[] = [];
  const THREE_HOURS_MS = 180 * 60 * 1000;

  for (const incoming of incomingTransactions) {
    if (incoming.isDeleted) continue;

    for (const local of localTransactions) {
      if (local.isDeleted) continue;

      // Rule 1: Skip exact duplicate IDs (already committed/synced)
      if (incoming.id === local.id) continue;

      // Rule 2: Time proximity check (<= 180 minutes)
      const timeDeltaMs = Math.abs(incoming.timestamp - local.timestamp);
      if (timeDeltaMs > THREE_HOURS_MS) continue;

      // Rule 3: Account match check (same account or either null)
      const sameAccount =
        incoming.accountId === local.accountId ||
        incoming.accountId === null ||
        local.accountId === null;

      if (!sameAccount) continue;

      // Rule 4: Label fuzzy match check (Dice score >= 0.70 or exact label match)
      const label1 = incoming.label.toLowerCase().trim();
      const label2 = local.label.toLowerCase().trim();
      const exactLabelMatch = label1 === label2;
      const diceScore = calculateDiceCoefficient(label1, label2);

      const isSimilarityMatch = exactLabelMatch || diceScore >= 0.7;

      if (isSimilarityMatch) {
        // Preselect the entry with latest clientUpdatedAt
        const preselectedKeepId =
          incoming.clientUpdatedAt >= local.clientUpdatedAt ? incoming.id : local.id;

        clusters.push({
          clusterId: uuidv4(),
          originalTransaction: local,
          incomingTransaction: incoming,
          similarityScore: exactLabelMatch ? 1.0 : Number(diceScore.toFixed(2)),
          timeDeltaMinutes: Math.round(timeDeltaMs / (60 * 1000)),
          preselectedKeepId,
          status: 'PENDING',
        });
      }
    }
  }

  return clusters;
}
