import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearAppPin,
  loadSecurityConfig,
  setAppPin,
  verifyAppPin,
} from '../AppSecurity';

describe('AppSecurity — PIN Hashing & Lockout', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sets a salted SHA-256 PIN and verifies the correct PIN', async () => {
    const cfg = await setAppPin('2580');
    expect(cfg.lockEnabled).toBe(true);
    expect(cfg.pinHash).toBeDefined();
    expect(cfg.pinHash).not.toBe('2580');
    expect(cfg.pinSalt).toBeDefined();

    const ok = await verifyAppPin('2580');
    expect(ok.ok).toBe(true);
    expect(ok.lockedOutRemainingMs).toBe(0);
  });

  it('rejects non-4-digit PINs', async () => {
    await expect(setAppPin('12')).rejects.toThrow();
    await expect(setAppPin('abcd')).rejects.toThrow();
  });

  it('triggers a 30-second lockout after 5 consecutive wrong PIN attempts', async () => {
    await setAppPin('1357');

    for (let i = 0; i < 4; i++) {
      const res = await verifyAppPin('0000');
      expect(res.ok).toBe(false);
      expect(res.lockedOutRemainingMs).toBe(0);
    }

    const fifth = await verifyAppPin('0000');
    expect(fifth.ok).toBe(false);
    expect(fifth.lockedOutRemainingMs).toBeGreaterThan(25_000);

    // Even the correct PIN is blocked during active lockout
    const duringLockout = await verifyAppPin('1357');
    expect(duringLockout.ok).toBe(false);
    expect(duringLockout.lockedOutRemainingMs).toBeGreaterThan(0);
  });

  it('clears PIN and disables lock when biometric is off', async () => {
    await setAppPin('4321');
    clearAppPin();
    const cfg = loadSecurityConfig();
    expect(cfg.pinHash).toBeUndefined();
    expect(cfg.lockEnabled).toBe(false);
  });
});
