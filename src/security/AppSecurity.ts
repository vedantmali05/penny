export interface SecurityConfig {
  lockEnabled: boolean;
  useBiometric: boolean;
  pinHash?: string;
  pinSalt?: string;
  autoLockSeconds: number; // 0 = immediate on background
  screenPrivacy: boolean;
  failedAttempts: number;
  lockoutUntil: number;
}

const STORAGE_KEY = 'penny_security_config_v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

export function getDefaultSecurityConfig(): SecurityConfig {
  return {
    lockEnabled: false,
    useBiometric: false,
    autoLockSeconds: 0,
    screenPrivacy: true,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
}

export function loadSecurityConfig(): SecurityConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSecurityConfig();
    const parsed = JSON.parse(raw) as Partial<SecurityConfig>;
    return {
      ...getDefaultSecurityConfig(),
      ...parsed,
    };
  } catch {
    return getDefaultSecurityConfig();
  }
}

export function saveSecurityConfig(config: SecurityConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for restricted non-secure contexts
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function setAppPin(pin: string): Promise<SecurityConfig> {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error('PIN must be exactly 4 digits');
  }
  const salt = generateSaltHex();
  const pinHash = await hashPin(pin, salt);
  const current = loadSecurityConfig();
  const updated: SecurityConfig = {
    ...current,
    lockEnabled: true,
    pinSalt: salt,
    pinHash,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
  saveSecurityConfig(updated);
  return updated;
}

export function clearAppPin(): SecurityConfig {
  const current = loadSecurityConfig();
  const updated: SecurityConfig = {
    ...current,
    pinHash: undefined,
    pinSalt: undefined,
    lockEnabled: current.useBiometric,
    failedAttempts: 0,
    lockoutUntil: 0,
  };
  saveSecurityConfig(updated);
  return updated;
}

export async function verifyAppPin(pin: string): Promise<{
  ok: boolean;
  lockedOutRemainingMs: number;
  config: SecurityConfig;
}> {
  const config = loadSecurityConfig();
  const now = Date.now();

  if (config.lockoutUntil > now) {
    return {
      ok: false,
      lockedOutRemainingMs: config.lockoutUntil - now,
      config,
    };
  }

  if (!config.pinHash || !config.pinSalt) {
    return { ok: false, lockedOutRemainingMs: 0, config };
  }

  const candidateHash = await hashPin(pin, config.pinSalt);
  if (candidateHash === config.pinHash) {
    const reset: SecurityConfig = {
      ...config,
      failedAttempts: 0,
      lockoutUntil: 0,
    };
    saveSecurityConfig(reset);
    return { ok: true, lockedOutRemainingMs: 0, config: reset };
  }

  const nextAttempts = (config.failedAttempts || 0) + 1;
  const shouldLockout = nextAttempts >= MAX_FAILED_ATTEMPTS;
  const nextConfig: SecurityConfig = {
    ...config,
    failedAttempts: shouldLockout ? 0 : nextAttempts,
    lockoutUntil: shouldLockout ? now + LOCKOUT_DURATION_MS : 0,
  };
  saveSecurityConfig(nextConfig);

  return {
    ok: false,
    lockedOutRemainingMs: shouldLockout ? LOCKOUT_DURATION_MS : 0,
    config: nextConfig,
  };
}
