import React, { useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { Button } from '../ui/button';
import { AppLockPlugin } from '../../security/AppLockPlugin';
import { verifyAppPin, type SecurityConfig } from '../../security/AppSecurity';

interface AppLockScreenProps {
  config: SecurityConfig;
  onUnlock: () => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  config,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const biometricPromptedRef = useRef(false);
  const isAuthenticatingRef = useRef(false);

  const hasPin = Boolean(config.pinHash && config.pinSalt);

  const triggerBiometric = async () => {
    if (isAuthenticatingRef.current) return;
    isAuthenticatingRef.current = true;
    try {
      const { authenticated } = await AppLockPlugin.authenticateDevice({
        title: 'Unlock Penny',
        subtitle: 'Verify your identity to access your finances',
      });
      if (authenticated) {
        onUnlock();
      }
    } catch {
      // User cancelled or device auth unavailable; allow PIN fallback
    } finally {
      isAuthenticatingRef.current = false;
    }
  };

  useEffect(() => {
    if (config.useBiometric && !biometricPromptedRef.current) {
      biometricPromptedRef.current = true;
      triggerBiometric();
    }
  }, [config.useBiometric]);

  useEffect(() => {
    if (config.lockoutUntil > Date.now()) {
      setLockoutSeconds(Math.ceil((config.lockoutUntil - Date.now()) / 1000));
    }
  }, [config.lockoutUntil]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleDigit = async (digit: string) => {
    if (lockoutSeconds > 0 || pin.length >= 4) return;
    setError(null);
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      const res = await verifyAppPin(next);
      if (res.ok) {
        setPin('');
        onUnlock();
      } else if (res.lockedOutRemainingMs > 0) {
        setPin('');
        setLockoutSeconds(Math.ceil(res.lockedOutRemainingMs / 1000));
        setError('Too many attempts. Try again shortly.');
      } else {
        setPin('');
        setError('Incorrect PIN');
      }
    }
  };

  const handleBackspace = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
      setError(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center px-6 py-8 select-none">
      <div className="w-full max-w-xs flex flex-col items-center space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="size-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <Lock className="size-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Penny is Locked
          </h1>
          <p className="text-xs text-muted-foreground">
            {lockoutSeconds > 0
              ? `Locked for ${lockoutSeconds}s`
              : hasPin
                ? 'Enter your 4-digit PIN to continue'
                : 'Unlock with your device credentials'}
          </p>
        </div>

        {hasPin && (
          <>
            <div className="flex items-center justify-center gap-4 py-1">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`size-3.5 rounded-full transition-all duration-150 ${
                    idx < pin.length
                      ? 'bg-primary scale-110'
                      : 'bg-muted-foreground/25'
                  }`}
                />
              ))}
            </div>

            {error && (
              <p className="text-xs font-semibold text-destructive text-center">
                {error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 w-full pt-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={lockoutSeconds > 0}
                  onClick={() => handleDigit(digit)}
                  className="h-14 rounded-2xl bg-card border border-border/50 text-lg font-bold tabular-nums text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer disabled:opacity-40"
                >
                  {digit}
                </button>
              ))}

              {config.useBiometric ? (
                <button
                  type="button"
                  onClick={triggerBiometric}
                  aria-label="Unlock with Biometrics"
                  className="h-14 rounded-2xl bg-muted/60 border border-border/40 flex items-center justify-center text-companion-dark hover:bg-muted active:scale-95 transition-all cursor-pointer"
                >
                  <Fingerprint className="size-6" />
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                disabled={lockoutSeconds > 0}
                onClick={() => handleDigit('0')}
                className="h-14 rounded-2xl bg-card border border-border/50 text-lg font-bold tabular-nums text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer disabled:opacity-40"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Backspace"
                className="h-14 rounded-2xl bg-muted/60 border border-border/40 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer"
              >
                <Delete className="size-5" />
              </button>
            </div>
          </>
        )}

        {config.useBiometric && !hasPin && (
          <Button
            type="button"
            onClick={triggerBiometric}
            className="w-full h-12 rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white font-semibold gap-2 cursor-pointer"
          >
            <Fingerprint className="size-5" />
            <span>Unlock with Biometrics</span>
          </Button>
        )}
      </div>
    </div>
  );
};
