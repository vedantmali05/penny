export type EventType =
  | 'INITIATED'
  | 'DEBIT_CONFIRMED'
  | 'CREDIT_CONFIRMED'
  | 'PENDING'
  | 'FAILED'
  | 'DECLINED'
  | 'REVERSED'
  | 'REFUND'
  | 'BALANCE_ONLY'
  | 'IGNORE'
  | 'UNKNOWN';

export type CandidateState =
  | 'PENDING'
  | 'READY'
  | 'APPROVED'
  | 'REJECTED'
  | 'DISMISSED'
  | 'FAILED'
  | 'REVERSED'
  | 'DUPLICATE';

export type ConfidenceLevel = 'HIGH' | 'LOW';

export interface SmsEvent {
  id: string;
  bodyHash: string;
  sender: string;
  receivedAt: number;
  subscriptionId?: number;
  bankId?: string;
  templateId?: string;
  eventType: EventType;
  amount?: number;
  direction?: 'DEBIT' | 'CREDIT';
  accountSuffix?: string;
  refId?: string;
  counterparty?: string;
  balanceAfter?: number;
  occurredAt?: number;
  candidateId?: string;
  rawBody?: string; // Purged after parse
  parsedAt: number;
}

export interface SmsCandidate {
  id: string;
  state: CandidateState;
  amount: number;
  direction: 'DEBIT' | 'CREDIT';
  counterparty?: string;
  refId?: string;
  occurredAt: number;
  accountId?: string;
  senderId?: string;
  accountSuffix?: string;
  confidence: ConfidenceLevel;
  eventIds: string[];
  duplicateOf?: string;
  flags: string[];
  transactionId?: string;
  updatedAt: number;
}

export interface SmsAccountMap {
  id: string;
  senderId: string;
  suffix?: string;
  subscriptionId?: number;
  accountId: string;
}

export interface NativeMessage {
  id: string;
  sender: string;
  body: string;
  timestamp: number;
  subscriptionId?: number;
}
