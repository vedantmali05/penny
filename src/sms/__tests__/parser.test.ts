import { describe, it, expect } from 'vitest';
import { parseSmsMessage } from '../SmsParser';

describe('SmsParser — Real BOM & HDFC Fixtures', () => {
  it('1. parses BOM UPI credit from PADMA', () => {
    const res = parseSmsMessage({
      id: '1',
      sender: 'BMBANK',
      timestamp: 1731920000000,
      body: 'A/c X4148 credited with Rs. 500.00 on 18-Nov-26 from PADMA RRN: 632241626326 -Bank of Maharashtra',
    });
    expect(res.bankId).toBe('bom');
    expect(res.templateId).toBe('bom-upi-credit');
    expect(res.eventType).toBe('CREDIT_CONFIRMED');
    expect(res.direction).toBe('CREDIT');
    expect(res.amount).toBe(500);
    expect(res.accountSuffix).toBe('X4148');
    expect(res.counterparty).toBe('PADMA');
    expect(res.refId).toBe('632241626326');
    expect(res.rawBody).toBeUndefined();
  });

  it('2. parses BOM UPI LITE Top-up (500.00) with no account suffix', () => {
    const res = parseSmsMessage({
      id: '2',
      sender: 'MAHABK',
      timestamp: 1732000000000,
      body: 'UPI LITE Top-up amounting to Rs. 500.00  has been successful. RRN : 102643655844 - Bank of Maharashtra',
    });
    expect(res.bankId).toBe('bom');
    expect(res.templateId).toBe('bom-upi-lite-topup');
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.direction).toBe('DEBIT');
    expect(res.amount).toBe(500);
    expect(res.accountSuffix).toBeUndefined();
    expect(res.counterparty).toBe('UPI Lite');
    expect(res.refId).toBe('102643655844');
  });

  it('3. parses BOM UPI credit from NANDKISHOR LAXM', () => {
    const res = parseSmsMessage({
      id: '3',
      sender: 'BMBANK',
      timestamp: 1732260000000,
      body: 'A/c X4148 credited with Rs. 1000.00 on 22-Nov-26 from NANDKISHOR LAXM RRN: 632604605401 -Bank of Maharashtra',
    });
    expect(res.eventType).toBe('CREDIT_CONFIRMED');
    expect(res.amount).toBe(1000);
    expect(res.counterparty).toBe('NANDKISHOR LAXM');
    expect(res.refId).toBe('632604605401');
  });

  it('4. parses BOM UPI LITE Top-up (60.00)', () => {
    const res = parseSmsMessage({
      id: '4',
      sender: 'MAHABK',
      timestamp: 1732300000000,
      body: 'UPI LITE Top-up amounting to Rs. 60.00  has been successful. RRN : 116286374519 - Bank of Maharashtra',
    });
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.amount).toBe(60);
    expect(res.counterparty).toBe('UPI Lite');
    expect(res.refId).toBe('116286374519');
  });

  it('5. parses BOM UPI debit to VENDEKIN TECHNO', () => {
    const res = parseSmsMessage({
      id: '5',
      sender: 'BMBANK',
      timestamp: 1732360000000,
      body: 'A/c X4148 debited by Rs. 40.00 for UPI payment to VENDEKIN TECHNO on 23-Nov-26 RRN: 632796969274. if not you, call 18002123646 / SMS BLOCK UPI to 9930680418 -Bank of Maharashtra',
    });
    expect(res.templateId).toBe('bom-upi-debit');
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.amount).toBe(40);
    expect(res.accountSuffix).toBe('X4148');
    expect(res.counterparty).toBe('VENDEKIN TECHNO');
    expect(res.refId).toBe('632796969274');
  });

  it('6. parses BOM UPI debit to HungerBox (38.00)', () => {
    const res = parseSmsMessage({
      id: '6',
      sender: 'BMBANK',
      timestamp: 1732530000000,
      body: 'A/c X4148 debited by Rs. 38.00 for UPI payment to HungerBox on 25-Nov-26 RRN: 669590474645. if not you, call 18002123646 / SMS BLOCK UPI to 9930680418 -Bank of Maharashtra',
    });
    expect(res.amount).toBe(38);
    expect(res.counterparty).toBe('HungerBox');
    expect(res.refId).toBe('669590474645');
  });

  it('7. parses BOM UPI debit to HungerBox (92.00)', () => {
    const res = parseSmsMessage({
      id: '7',
      sender: 'BMBANK',
      timestamp: 1732450000000,
      body: 'A/c X4148 debited by Rs. 92.00 for UPI payment to HungerBox on 24-Nov-26 RRN: 669486517217. if not you, call 18002123646 / SMS BLOCK UPI to 9930680418 -Bank of Maharashtra',
    });
    expect(res.amount).toBe(92);
    expect(res.counterparty).toBe('HungerBox');
    expect(res.refId).toBe('669486517217');
  });

  it('8. parses BOM UPI debit with decimal amount (70.83) to PUNE MAHANAGAR', () => {
    const res = parseSmsMessage({
      id: '8',
      sender: 'BMBANK',
      timestamp: 1732280000000,
      body: 'A/c X4148 debited by Rs. 70.83 for UPI payment to PUNE MAHANAGAR  on 22-Nov-26 RRN: 669258758955. if not you, call 18002123646 / SMS BLOCK UPI to 9930680418 -Bank of Maharashtra',
    });
    expect(res.amount).toBe(70.83);
    expect(res.counterparty).toBe('PUNE MAHANAGAR');
    expect(res.refId).toBe('669258758955');
  });

  it('9. parses HDFC multiline UPI sent SMS and strips Mr prefix', () => {
    const res = parseSmsMessage({
      id: '9',
      sender: 'HDFCBK',
      timestamp: 1732790000000,
      body: `Sent Rs.199.00
From HDFC Bank A/C *6661
To Mr VEDANT NANDKISHOR MALI
On 28/11/26
Ref 133445263909
Not You?
Call 18002586161/SMS BLOCK UPI to 7308080808`,
    });
    expect(res.bankId).toBe('hdfc');
    expect(res.templateId).toBe('hdfc-upi-sent');
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.direction).toBe('DEBIT');
    expect(res.amount).toBe(199);
    expect(res.accountSuffix).toBe('6661');
    expect(res.counterparty).toBe('VEDANT NANDKISHOR MALI');
    expect(res.refId).toBe('133445263909');
  });

  it('10. parses HDFC Credit Alert SMS with XX6661 and VPA', () => {
    const res = parseSmsMessage({
      id: '10b',
      sender: 'HDFCBK',
      timestamp: 1732790000000,
      body: 'Credit Alert! Rs.100.00 credited to HDFC Bank A/c XX6661 on 28-11-26 from VPA *05-1@okicici (UPI 669874816046)',
    });
    expect(res.bankId).toBe('hdfc');
    expect(res.templateId).toBe('hdfc-credit-alert');
    expect(res.eventType).toBe('CREDIT_CONFIRMED');
    expect(res.direction).toBe('CREDIT');
    expect(res.amount).toBe(100);
    expect(res.accountSuffix).toBe('XX6661');
    expect(res.counterparty).toBe('*05-1@okicici');
    expect(res.refId).toBe('669874816046');
  });

  it('classifies failed/declined SMS as FAILED before debit matching', () => {
    const res = parseSmsMessage({
      id: '10',
      sender: 'HDFCBK',
      timestamp: 1732790000000,
      body: 'Your UPI txn of Rs. 250.00 from HDFC Bank A/C *6661 has failed due to insufficient funds. Ref 998877665544',
    });
    expect(res.eventType).toBe('FAILED');
    expect(res.amount).toBe(250);
    expect(res.rawBody).toBeUndefined();
  });

  it('classifies OTP and promotional SMS as IGNORE', () => {
    const otp = parseSmsMessage({
      id: '11',
      sender: 'HDFCBK',
      timestamp: 1732790000000,
      body: '482910 is your OTP for transaction of Rs. 500.00. Do not share with anyone.',
    });
    expect(otp.eventType).toBe('IGNORE');
    expect(otp.rawBody).toBeUndefined();
  });

  it('classifies balance-only SMS as BALANCE_ONLY', () => {
    const bal = parseSmsMessage({
      id: '12',
      sender: 'BMBANK',
      timestamp: 1732790000000,
      body: 'Available balance in A/c X4148 is Rs. 12,450.00 -Bank of Maharashtra',
    });
    expect(bal.eventType).toBe('BALANCE_ONLY');
    expect(bal.balanceAfter).toBe(12450);
  });

  it('classifies unrecognized allowlisted message as UNKNOWN', () => {
    const unk = parseSmsMessage({
      id: '13',
      sender: 'BMBANK',
      timestamp: 1732790000000,
      body: 'Thank you for banking with Bank of Maharashtra. Update your KYC.',
    });
    expect(unk.eventType).toBe('UNKNOWN');
    expect(unk.rawBody).toBeUndefined();
  });
});

describe('SmsParser — Real Gmail Bank Notification Fixtures', () => {
  it('1. parses HDFC email debit to MR DIY (Rs. 179.00)', () => {
    const res = parseSmsMessage({
      id: 'e1',
      sender: 'HDFC Bank InstaAlerts',
      timestamp: 1732980000000,
      body: `You have done a UPI txn. Check details!
Dear Customer,
Greetings from HDFC Bank!
Rs.179.00 is debited from your account ending 6661 towards VPA **********5949@hdfcbank (MR DIY) on 30-11-26.
UPI transaction reference no.: 133571579171.`,
    });
    expect(res.bankId).toBe('hdfc');
    expect(res.templateId).toBe('hdfc-email-debit');
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.direction).toBe('DEBIT');
    expect(res.amount).toBe(179);
    expect(res.accountSuffix).toBe('6661');
    expect(res.counterparty).toBe('MR DIY');
    expect(res.refId).toBe('133571579171');
  });

  it('2. parses HDFC email debit to VEDANT (Rs. 10000.00)', () => {
    const res = parseSmsMessage({
      id: 'e2',
      sender: 'HDFC Bank InstaAlerts',
      timestamp: 1733030000000,
      body: 'Rs.10000.00 is debited from your account ending 6661 towards VPA **********05-1@okicici (Mr VEDANT NANDKISHOR MALI1) on 01-12-26. UPI transaction reference no.: 670175092989.',
    });
    expect(res.templateId).toBe('hdfc-email-debit');
    expect(res.amount).toBe(10000);
    expect(res.counterparty).toBe('VEDANT NANDKISHOR MALI1');
    expect(res.refId).toBe('670175092989');
  });

  it('3. parses HDFC email credit (Rs. 6000.00)', () => {
    const res = parseSmsMessage({
      id: 'e3',
      sender: 'HDFC Bank InstaAlerts',
      timestamp: 1733030060000,
      body: `We're writing to inform you that Rs.6000.00 has been successfully credited to your HDFC Bank account ending in 6661.
Transaction Details:
a. Date: 01-12-26
b. Sender: Mr VEDANT NANDKISHOR MALI1 (VPA: **********05-1@okicici)
c. UPI Reference No.: 670103524325`,
    });
    expect(res.bankId).toBe('hdfc');
    expect(res.templateId).toBe('hdfc-email-credit');
    expect(res.eventType).toBe('CREDIT_CONFIRMED');
    expect(res.direction).toBe('CREDIT');
    expect(res.amount).toBe(6000);
    expect(res.accountSuffix).toBe('6661');
    expect(res.counterparty).toBe('VEDANT NANDKISHOR MALI1');
    expect(res.refId).toBe('670103524325');
  });

  it('4. ignores HDFC SmartStatement email', () => {
    const res = parseSmsMessage({
      id: 'e4',
      sender: 'HDFC Bank Smart Statement',
      timestamp: 1732840000000,
      body: 'Email Account Statement of your HDFC Bank Account ***6661. Here is your HDFC Bank Account SmartStatement for the month of October 2026.',
    });
    expect(res.eventType).toBe('IGNORE');
  });

  it('5. parses BOM email debit (INR 100.00)', () => {
    const res = parseSmsMessage({
      id: 'e5',
      sender: 'Bank of Maharashtra',
      timestamp: 1732808000000,
      body: 'Your A/c No xx 4148 debited by INR 100.00 on 28-NOV-2026 with UPI RRN :669874816046. A/c Bal is INR 100.27 CR and AVL Bal is INR 100.27 CR',
    });
    expect(res.bankId).toBe('bom');
    expect(res.templateId).toBe('bom-email-debit');
    expect(res.eventType).toBe('DEBIT_CONFIRMED');
    expect(res.direction).toBe('DEBIT');
    expect(res.amount).toBe(100);
    expect(res.accountSuffix).toBe('xx 4148');
    expect(res.refId).toBe('669874816046');
  });

  it('6. parses BOM email credit (INR 900.00)', () => {
    const res = parseSmsMessage({
      id: 'e6',
      sender: 'Bank of Maharashtra',
      timestamp: 1733040000000,
      body: 'Your A/c No xx 4148 credited by INR 900.00 on 01-DEC-2026 with UPI RRN 633582088957. A/c Bal is INR 4,203.57 CR and AVL Bal is INR 4,203.57 CR-Bank of Maharashtra',
    });
    expect(res.bankId).toBe('bom');
    expect(res.templateId).toBe('bom-email-credit');
    expect(res.eventType).toBe('CREDIT_CONFIRMED');
    expect(res.direction).toBe('CREDIT');
    expect(res.amount).toBe(900);
    expect(res.accountSuffix).toBe('xx 4148');
    expect(res.refId).toBe('633582088957');
  });
});
