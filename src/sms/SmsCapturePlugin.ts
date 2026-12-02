import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { NativeMessage } from './smsTypes';

export interface SmsCapturePluginInterface {
  checkPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  setAllowlist(opts: { senders: string[] }): Promise<void>;
  getPending(opts: { limit: number }): Promise<{ messages: NativeMessage[] }>;
  ack(opts: { ids: string[] }): Promise<void>;
  clearQueue(): Promise<void>;
  scanRecent(opts?: { limit?: number; hours?: number }): Promise<{ messages: NativeMessage[] }>;
  checkNotificationPermission(): Promise<{ granted: boolean }>;
  requestNotificationPermission(): Promise<void>;
  isSmsEnabled(): Promise<{ enabled: boolean }>;
  setSmsEnabled(opts: { enabled: boolean }): Promise<void>;
  addListener(event: 'smsQueued', handler: () => void): Promise<PluginListenerHandle>;
}

const SmsCapture = registerPlugin<SmsCapturePluginInterface>('SmsCapture', {
  web: () => ({
    checkPermission: async () => ({ granted: false }),
    requestPermission: async () => ({ granted: false }),
    setAllowlist: async () => {},
    getPending: async () => ({ messages: [] }),
    ack: async () => {},
    clearQueue: async () => {},
    scanRecent: async () => ({ messages: [] }),
    checkNotificationPermission: async () => ({ granted: false }),
    requestNotificationPermission: async () => {},
    isSmsEnabled: async () => ({ enabled: false }),
    setSmsEnabled: async () => {},
    addListener: async () => ({ remove: async () => {} }),
  }),
});

export { SmsCapture as SmsCapturePlugin };
