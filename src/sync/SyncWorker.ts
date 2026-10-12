import { supabase, getAuthUserId, ensureAuth } from '../lib/supabase';
import { SyncQueue } from './SyncQueue';
import { db } from '../db/db';
import type { SyncEntityTable } from '../types';

function toSnakeCase(tableName: SyncEntityTable, record: any): any {
  const maps: Record<string, Record<string, string>> = {
    accounts: {
      userId: 'user_id',
      currentBalance: 'current_balance',
      isDefault: 'is_default',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    transactions: {
      userId: 'user_id',
      accountId: 'account_id',
      rawExpression: 'raw_expression',
      mutationType: 'mutation_type',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    debts: {
      userId: 'user_id',
      personId: 'person_id',
      personName: 'person_name',
      remainingAmount: 'remaining_amount',
      balanceDeductible: 'balance_deductible',
      settlementAccountId: 'settlement_account_id',
      sourceAccountId: 'source_account_id',
      rawExpression: 'raw_expression',
      settledAt: 'settled_at',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
    people: {
      userId: 'user_id',
      avatarSeed: 'avatar_seed',
      colorTheme: 'color_theme',
      clientUpdatedAt: 'client_updated_at',
      isDeleted: 'is_deleted',
    },
  };
  const fieldMap = maps[tableName] ?? {};
  const result: any = {};
  for (const [key, value] of Object.entries(record)) {
    result[fieldMap[key] ?? key] = value;
  }
  return result;
}

function toCamelCase(tableName: SyncEntityTable, record: any): any {
  const maps: Record<string, Record<string, string>> = {
    accounts: {
      user_id: 'userId',
      current_balance: 'currentBalance',
      is_default: 'isDefault',
      client_updated_at: 'clientUpdatedAt',
      is_deleted: 'isDeleted',
    },
    transactions: {
      user_id: 'userId',
      account_id: 'accountId',
      raw_expression: 'rawExpression',
      mutation_type: 'mutationType',
      client_updated_at: 'clientUpdatedAt',
      is_deleted: 'isDeleted',
    },
    debts: {
      user_id: 'userId',
      person_id: 'personId',
      person_name: 'personName',
      remaining_amount: 'remainingAmount',
      balance_deductible: 'balanceDeductible',
      settlement_account_id: 'settlementAccountId',
      source_account_id: 'sourceAccountId',
      raw_expression: 'rawExpression',
      settled_at: 'settledAt',
      client_updated_at: 'clientUpdatedAt',
      is_deleted: 'isDeleted',
    },
    people: {
      user_id: 'userId',
      avatar_seed: 'avatarSeed',
      color_theme: 'colorTheme',
      client_updated_at: 'clientUpdatedAt',
      is_deleted: 'isDeleted',
    },
  };
  const fieldMap = maps[tableName] ?? {};
  const result: any = {};
  for (const [key, value] of Object.entries(record)) {
    result[fieldMap[key] ?? key] = value;
  }
  return result;
}

export class SyncWorker {
  private static isFlushing = false;
  private static MAX_ATTEMPTS = 5;

  static async flush(): Promise<void> {
    if (this.isFlushing || !navigator.onLine) return;
    this.isFlushing = true;

    try {
      const items = await SyncQueue.getPendingItems();

      for (const item of items) {
        if (item.attempts >= this.MAX_ATTEMPTS) {
          // Remove items that reached max attempts
          await SyncQueue.remove(item.queueId);
          continue;
        }

        try {
          const { tableName, operation, entityId, payload } = item;

          if (operation === 'INSERT' || operation === 'UPDATE') {
            // Fetch full record from local IndexedDB to guarantee all required NOT NULL columns exist
            const table = db[tableName] as any;
            const fullLocalRecord = table ? await table.get(entityId) : null;
            const recordToSync = fullLocalRecord ? { ...fullLocalRecord, ...payload } : payload;

            // If entity no longer exists locally or lacks required columns for accounts, discard broken queue item
            if (tableName === 'accounts' && !recordToSync?.name) {
              console.warn(`[SyncWorker] Discarding invalid account payload missing name for ID ${entityId}`);
              await SyncQueue.remove(item.queueId);
              continue;
            }

            const transformed = toSnakeCase(tableName, recordToSync);

            // Ensure valid UUID for user_id to pass PostgreSQL type checks
            let currentUserId = getAuthUserId();
            if (!currentUserId) {
              currentUserId = await ensureAuth();
            }
            if (currentUserId) {
              transformed.user_id = currentUserId;
            }

            const { error } = await supabase
              .from(tableName)
              .upsert(transformed);

            if (error) throw error;
          } else if (operation === 'DELETE') {
            const { error } = await supabase
              .from(tableName)
              .delete()
              .eq('id', entityId);

            if (error) throw error;
          }

          // Successfully committed to Supabase
          await SyncQueue.remove(item.queueId);
        } catch (err: any) {
          const msg = err?.message || 'Supabase sync failed';
          console.error(`SyncWorker error for ${item.tableName} (${item.entityId}):`, msg, err);
          await SyncQueue.recordFailure(item.queueId, msg);
        }
      }
    } finally {
      this.isFlushing = false;
    }
  }

  static async pushLocalToRemote(): Promise<void> {
    if (!navigator.onLine) return;
    // Push pending queued mutations only — do not blindly clobber remote with stale records
    await SyncWorker.flush();
  }

  static async pullAllFromRemote(): Promise<void> {
    if (!navigator.onLine) return;
    const tables: SyncEntityTable[] = ['accounts', 'transactions', 'debts', 'people'];

    // Identify pending entities in local sync queue so in-flight local edits aren't discarded
    const pendingItems = await SyncQueue.getPendingItems();
    const pendingEntityIds = new Set(pendingItems.map((item) => item.entityId));

    for (const tableName of tables) {
      try {
        const { data, error } = await supabase
          .from(tableName)
          .select('*');

        if (error || !data) {
          if (error) console.warn(`[SyncWorker] Error pulling ${tableName} from remote:`, error.message);
          continue;
        }

        const table = db[tableName] as any;
        if (!table) continue;

        for (const remoteRow of data) {
          const camel = toCamelCase(tableName, remoteRow);

          // Type normalization
          if (tableName === 'accounts' && typeof camel.currentBalance === 'string') {
            camel.currentBalance = parseFloat(camel.currentBalance) || 0;
          }
          if (camel.clientUpdatedAt) {
            camel.clientUpdatedAt = Number(camel.clientUpdatedAt);
          }

          // Do NOT overwrite if this entity has a pending local uncommitted edit
          if (pendingEntityIds.has(camel.id)) {
            continue;
          }

          const existing = await table.get(camel.id);
          if (!existing) {
            await table.put(camel);
          } else {
            const remoteTs = camel.clientUpdatedAt || 0;
            const localTs = existing.clientUpdatedAt || 0;
            // Apply remote update if remote is newer or equal, or if local has no pending edits
            if (remoteTs >= localTs - 2000 || !pendingEntityIds.has(camel.id)) {
              await table.put(camel);
            }
          }
        }
      } catch (err) {
        console.warn(`[SyncWorker] Failed pulling ${tableName} from remote:`, err);
      }
    }
  }

  static async handleRemoteChange(tableName: SyncEntityTable, payload: any): Promise<void> {
    const table = db[tableName] as any;
    if (!table) return;

    if (payload.eventType === 'DELETE') {
      const entityId = payload.old?.id;
      if (entityId) {
        await table.delete(entityId);
      }
      return;
    }

    if (!payload.new) return;
    const camel = toCamelCase(tableName, payload.new);
    if (tableName === 'accounts' && typeof camel.currentBalance === 'string') {
      camel.currentBalance = parseFloat(camel.currentBalance) || 0;
    }
    if (camel.clientUpdatedAt) {
      camel.clientUpdatedAt = Number(camel.clientUpdatedAt);
    }

    // Do NOT overwrite if we have a pending local uncommitted edit for this item
    const pendingItems = await SyncQueue.getPendingItems();
    if (pendingItems.some((item) => item.entityId === camel.id)) {
      return;
    }

    await table.put(camel);
  }

  static subscribeToRealtime(): void {
    const tables: SyncEntityTable[] = ['accounts', 'transactions', 'debts', 'people'];
    for (const table of tables) {
      const channel = supabase.channel(`public:${table}:${Date.now()}`);
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table }, async (payload) => {
          console.log(`[Realtime] Remote update on ${table}:`, payload.eventType);
          await SyncWorker.handleRemoteChange(table, payload);
        })
        .subscribe((status, err) => {
          if (status === 'SUBSCRIBED') {
            console.log(`[Realtime] Subscribed to ${table}`);
          } else if (status === 'CHANNEL_ERROR') {
            console.warn(`[Realtime] Subscription error on ${table}:`, err);
          }
        });
    }
  }

  static startSyncListeners(): void {
    if (typeof window !== 'undefined') {
      // Tab focus / visibility change triggers immediate refresh
      const onFocusOrVisible = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          SyncWorker.pullAllFromRemote().then(() => SyncWorker.flush());
        }
      };
      window.addEventListener('focus', onFocusOrVisible);
      document.addEventListener('visibilitychange', onFocusOrVisible);
      window.addEventListener('online', () => {
        SyncWorker.pullAllFromRemote().then(() => SyncWorker.flush());
      });

      // Periodic background pull (every 10s when active) as reliable fallback
      setInterval(() => {
        if (navigator.onLine && document.visibilityState === 'visible') {
          SyncWorker.pullAllFromRemote().then(() => SyncWorker.flush());
        }
      }, 10000);
    }

    SyncWorker.subscribeToRealtime();
    // Pull latest data first, then flush local changes
    SyncWorker.pullAllFromRemote().then(() => SyncWorker.flush());
  }
}
