import { registerPlugin } from '@capacitor/core';

export interface AppLockPluginInterface {
  isDeviceSecure(): Promise<{ secure: boolean }>;
  authenticateDevice(opts?: { title?: string; subtitle?: string }): Promise<{ authenticated: boolean; reason?: string }>;
  setScreenPrivacy(opts: { enabled: boolean }): Promise<void>;
}

export const AppLockPlugin = registerPlugin<AppLockPluginInterface>('AppLock', {
  web: () => ({
    isDeviceSecure: async () => ({ secure: false }),
    authenticateDevice: async () => ({ authenticated: false, reason: 'web_unsupported' }),
    setScreenPrivacy: async () => {},
  }),
});
