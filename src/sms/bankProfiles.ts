import type { EventType } from './smsTypes';

export interface BankTemplate {
  id: string;
  regex: RegExp;
  eventType: EventType;
  direction?: 'DEBIT' | 'CREDIT';
  defaultCounterparty?: string;
}

export interface BankProfile {
  id: string;
  senderPatterns: RegExp[];
  bodyPatterns?: RegExp[];
  templates: BankTemplate[];
}

export const BANK_PROFILES: BankProfile[] = [
  {
    id: 'bom',
    senderPatterns: [/BOM/i, /MAHABK/i, /BMBANK/i, /BOMBNK/i, /MAHBNK/i, /Bank of Maharashtra/i, /mahaalert/i],
    bodyPatterns: [/Bank of Maharashtra/i],
    templates: [
      {
        id: 'bom-upi-debit',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        regex: /A\/c\s+(?<suffix>[A-Z0-9*]+)\s+debited by\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+for UPI payment to\s+(?<counterparty>.+?)\s+on\s+(?<date>[\d\-\/A-Za-z]+)\s+RRN:\s*(?<refId>\d+)/i,
      },
      {
        id: 'bom-upi-credit',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        regex: /A\/c\s+(?<suffix>[A-Z0-9*]+)\s+credited with\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+on\s+(?<date>[\d\-\/A-Za-z]+)\s+from\s+(?<counterparty>.+?)\s+RRN:\s*(?<refId>\d+)/i,
      },
      {
        id: 'bom-upi-lite-topup',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        defaultCounterparty: 'UPI Lite',
        regex: /UPI LITE Top-up amounting to\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+has been successful\.\s+RRN\s*:\s*(?<refId>\d+)/i,
      },
      {
        id: 'bom-email-debit',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        defaultCounterparty: 'UPI Payment',
        regex: /Your A\/c No\s+(?<suffix>[A-Za-z0-9\s*]+?)\s+debited by\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+on\s+(?<date>[\d\-\/A-Za-z]+)\s+with UPI RRN\s*:?\s*(?<refId>\d+)/i,
      },
      {
        id: 'bom-email-credit',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        defaultCounterparty: 'UPI Credit',
        regex: /Your A\/c No\s+(?<suffix>[A-Za-z0-9\s*]+?)\s+credited by\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+on\s+(?<date>[\d\-\/A-Za-z]+)\s+with UPI RRN\s*:?\s*(?<refId>\d+)/i,
      },
      {
        id: 'bom-generic-debit',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        regex: /A\/c\s+(?<suffix>[A-Z0-9*]+)\s+debited\s+(?:by|with|for)\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)(?:.*?RRN\s*:?\s*(?<refId>\d+))?/i,
      },
      {
        id: 'bom-generic-credit',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        regex: /A\/c\s+(?<suffix>[A-Z0-9*]+)\s+credited\s+(?:by|with|for)\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)(?:.*?RRN\s*:?\s*(?<refId>\d+))?/i,
      },
    ],
  },
  {
    id: 'hdfc',
    senderPatterns: [/HDFCBK/i, /HDFC/i],
    bodyPatterns: [/HDFC Bank/i],
    templates: [
      {
        id: 'hdfc-email-debit',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        regex: /(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+is debited from your account ending\s+(?<suffix>\d+)\s+towards\s+(?:VPA\s+)?\S+\s*\((?<counterparty>[^)]+)\)\s+on\s+(?<date>[\d\/\-]+).*?(?:UPI\s+transaction\s+reference\s+no\.?|RRN)\s*:?\s*(?<refId>\d+)/i,
      },
      {
        id: 'hdfc-email-credit',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        regex: /(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+has been successfully credited to your HDFC Bank account ending in\s+(?<suffix>\d+).*?Date:\s*(?<date>[\d\/\-]+).*?Sender:\s*(?<counterparty>.+?)\s*(?:\(VPA:|c\.).*?(?:UPI\s+Reference\s+No\.?|RRN)\s*:?\s*(?<refId>\d+)/i,
      },
      {
        id: 'hdfc-upi-sent',
        eventType: 'DEBIT_CONFIRMED',
        direction: 'DEBIT',
        regex: /Sent\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+From\s+HDFC\s+Bank\s+A\/C\s+\*(?<suffix>\d+)\s+To\s+(?<counterparty>.+?)\s+On\s+(?<date>[\d\/\-]+)\s+Ref\s+(?<refId>\d+)/i,
      },
      {
        id: 'hdfc-credit-alert',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        regex: /Credit\s+Alert!\s*(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+credited\s+to\s+HDFC\s+Bank\s+A\/c\s+(?<suffix>[A-Z0-9*]+)\s+on\s+(?<date>[\d\/\-]+)\s+from\s+(?:VPA\s+)?(?<counterparty>.+?)\s*\(UPI\s+(?<refId>\d+)\)/i,
      },
      {
        id: 'hdfc-upi-credit',
        eventType: 'CREDIT_CONFIRMED',
        direction: 'CREDIT',
        regex: /(?:Received|Credited)\s+(?:Rs\.?|INR|₹)\s*(?<amount>[\d,]+(?:\.\d{1,2})?)\s+(?:in|to)\s+HDFC\s+Bank\s+A\/C\s+\*(?<suffix>\d+)\s+(?:from\s+(?<counterparty>.+?)\s+)?(?:on\s+(?<date>[\d\/\-]+)\s+)?(?:Ref|RRN)\s*:?\s*(?<refId>\d+)/i,
      },
    ],
  },
];

export const DEFAULT_ALLOWLIST_SENDERS = [
  'BOM',
  'MAHABK',
  'BMBANK',
  'BOMBNK',
  'MAHBNK',
  'HDFCBK',
  'HDFC',
];
