import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Android back button: close whatever is open, otherwise minimise instead of losing the running game. */
export function initNative() {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', () => {
    const open = document.querySelector('.strategic-map-overlay, .overlay, .shell__section, .shell__sheet:not(.shell__sheet--collapsed)');
    if (open) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else void App.minimizeApp();
  });
}
