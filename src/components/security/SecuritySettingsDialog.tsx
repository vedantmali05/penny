import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { EyeOff, Fingerprint, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Switch } from '../ui/switch';
import { AppLockPlugin } from '../../security/AppLockPlugin';
import {
  clearAppPin,
  loadSecurityConfig,
  saveSecurityConfig,
  setAppPin,
  type SecurityConfig,
} from '../../security/AppSecurity';

interface SecuritySettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigChange: (config: SecurityConfig) => void;
  onLockNow: () => void;
}

export const SecuritySettingsDialog: React.FC<SecuritySettingsDialogProps> = ({
  isOpen,
  onClose,
  onConfigChange,
  onLockNow,
}) => {
  const [config, setConfig] = useState<SecurityConfig>(() => loadSecurityConfig());
  const [isDeviceSecure, setIsDeviceSecure] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setConfig(loadSecurityConfig());
    setShowPinSetup(false);
    setPinInput('');
    setConfirmPinInput('');
    if (Capacitor.isNativePlatform()) {
      AppLockPlugin.isDeviceSecure().then(({ secure }) => setIsDeviceSecure(secure));
    }
  }, [isOpen]);

  const updateConfig = (next: SecurityConfig) => {
    setConfig(next);
    saveSecurityConfig(next);
    onConfigChange(next);
  };

  const handleToggleLock = (enabled: boolean) => {
    if (enabled) {
      if (!config.pinHash && !config.useBiometric) {
        if (isDeviceSecure) {
          updateConfig({ ...config, lockEnabled: true, useBiometric: true });
          toast.success('App lock enabled with device biometrics');
        } else {
          setShowPinSetup(true);
        }
        return;
      }
      updateConfig({ ...config, lockEnabled: true });
      toast.success('App lock enabled');
    } else {
      updateConfig({ ...config, lockEnabled: false });
      toast('App lock disabled');
    }
  };

  const handleToggleBiometric = (enabled: boolean) => {
    const nextLockEnabled = enabled ? true : Boolean(config.pinHash) && config.lockEnabled;
    updateConfig({
      ...config,
      useBiometric: enabled,
      lockEnabled: nextLockEnabled,
    });
  };

  const handleToggleScreenPrivacy = async (enabled: boolean) => {
    updateConfig({ ...config, screenPrivacy: enabled });
    if (Capacitor.isNativePlatform()) {
      await AppLockPlugin.setScreenPrivacy({ enabled });
    }
    toast.success(enabled ? 'Screenshots & app preview hidden' : 'Screen privacy disabled');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      toast.error('PIN must be 4 digits');
      return;
    }
    if (pinInput !== confirmPinInput) {
      toast.error('PINs do not match');
      return;
    }
    const next = await setAppPin(pinInput);
    setConfig(next);
    onConfigChange(next);
    setShowPinSetup(false);
    setPinInput('');
    setConfirmPinInput('');
    toast.success('4-digit PIN saved');
  };

  const handleRemovePin = () => {
    const next = clearAppPin();
    setConfig(next);
    onConfigChange(next);
    toast('PIN removed');
  };

  const hasPin = Boolean(config.pinHash);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            <span>App Security</span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* App Lock Master Toggle */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-muted/60 border border-border/40">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Lock className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">App Lock</p>
                <p className="text-xs text-muted-foreground">
                  Require PIN or biometrics on open
                </p>
              </div>
            </div>
            <Switch
              checked={config.lockEnabled}
              onCheckedChange={handleToggleLock}
            />
          </div>

          {/* Biometric Toggle (Android with device lock) */}
          {Capacitor.isNativePlatform() && isDeviceSecure && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-muted/60 border border-border/40">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-companion/15 text-companion-dark flex items-center justify-center shrink-0">
                  <Fingerprint className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Biometric / Device Lock</p>
                  <p className="text-xs text-muted-foreground">
                    Use fingerprint, face, or phone PIN
                  </p>
                </div>
              </div>
              <Switch
                checked={config.useBiometric}
                onCheckedChange={handleToggleBiometric}
              />
            </div>
          )}

          {/* Screen Privacy (FLAG_SECURE on Android) */}
          {Capacitor.isNativePlatform() && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-muted/60 border border-border/40">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-muted text-foreground flex items-center justify-center shrink-0">
                  <EyeOff className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Screen Privacy</p>
                  <p className="text-xs text-muted-foreground">
                    Block screenshots & hide balances in Recents
                  </p>
                </div>
              </div>
              <Switch
                checked={config.screenPrivacy}
                onCheckedChange={handleToggleScreenPrivacy}
              />
            </div>
          )}

          {/* 4-Digit PIN Setup / Management */}
          <div className="p-3.5 rounded-2xl bg-muted/60 border border-border/40 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-muted text-foreground flex items-center justify-center shrink-0">
                  <KeyRound className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">4-Digit PIN</p>
                  <p className="text-xs text-muted-foreground">
                    {hasPin ? 'PIN is configured (SHA-256 salted)' : 'No PIN set yet'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {hasPin && !showPinSetup && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemovePin}
                    className="text-xs text-muted-foreground hover:text-destructive rounded-full cursor-pointer"
                  >
                    Remove
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPinSetup(!showPinSetup)}
                  className="text-xs rounded-full cursor-pointer"
                >
                  {showPinSetup ? 'Cancel' : hasPin ? 'Change' : 'Set PIN'}
                </Button>
              </div>
            </div>

            {showPinSetup && (
              <form onSubmit={handleSavePin} className="space-y-3 pt-2 border-t border-border/40">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="pin-new" className="text-xs">New PIN</Label>
                    <Input
                      id="pin-new"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="4 digits"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="tabular-nums text-center tracking-widest"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="pin-confirm" className="text-xs">Confirm PIN</Label>
                    <Input
                      id="pin-confirm"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="4 digits"
                      value={confirmPinInput}
                      onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="tabular-nums text-center tracking-widest"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="w-full rounded-full bg-companion-dark hover:bg-companion-dark/90 text-white cursor-pointer"
                >
                  Save PIN & Enable Lock
                </Button>
              </form>
            )}
          </div>

          {/* Auto-Lock Delay */}
          {config.lockEnabled && (
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-semibold text-muted-foreground">Auto-lock on switch</span>
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Instant', value: 0 },
                  { label: '30s', value: 30 },
                  { label: '1m', value: 60 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateConfig({ ...config, autoLockSeconds: opt.value })}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      config.autoLockSeconds === opt.value
                        ? 'bg-primary text-white'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          {config.lockEnabled ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onLockNow();
              }}
              className="rounded-full text-xs gap-1.5 cursor-pointer"
            >
              <Lock className="size-3.5" />
              Lock Now
            </Button>
          ) : (
            <div />
          )}
          <Button type="button" onClick={onClose} className="rounded-full text-xs px-5 cursor-pointer">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
