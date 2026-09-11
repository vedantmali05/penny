import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';
import { SyncWorker } from '../sync/SyncWorker';

export async function initCapacitorShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch (err) {
    console.warn('[Capacitor] StatusBar setup:', err);
  }

  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
  } catch (err) {
    console.warn('[Capacitor] Keyboard setup:', err);
  }

  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      SyncWorker.flush();
    }
  });
}
