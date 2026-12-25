// Safe localStorage sandboxing/polyfill for iframes and third-party-cookie-blocked browsers
try {
  const testKey = '__storage_test__';
  window.localStorage.setItem(testKey, testKey);
  window.localStorage.removeItem(testKey);
} catch (e) {
  console.warn("localStorage is blocked or disabled in this environment. Using secure in-memory backup to prevent crash.", e);
  const memoryStore: Record<string, string> = {};
  const mockStorage: Storage = {
    get length() {
      return Object.keys(memoryStore).length;
    },
    clear: () => {
      for (const k in memoryStore) {
        delete memoryStore[k];
      }
    },
    getItem: (key: string) => {
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    },
    key: (index: number) => {
      return Object.keys(memoryStore)[index] || null;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    setItem: (key: string, value: string) => {
      memoryStore[key] = String(value);
    }
  };
  try {
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
      enumerable: true
    });
  } catch (err) {
    console.error("Could not override localStorage:", err);
  }
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { syncAppBuildCache } from './lib/pwaSync';

declare const __APP_BUILD_ID__: string;

const currentBuildId = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : '';

// Remove stale _sync query param after a manual PWA cache refresh
try {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.searchParams.has('_sync')) {
    currentUrl.searchParams.delete('_sync');
    window.history.replaceState({}, '', currentUrl.toString());
  }
} catch {
  // ignore URL errors
}

// Clear outdated Workbox/runtime caches whenever a new build is detected
void syncAppBuildCache(currentBuildId);

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  let hasReloadedForSW = false;
  try {
    hasReloadedForSW = window.sessionStorage.getItem('midad_sw_reloaded') === currentBuildId;
  } catch {
    // ignore storage errors
  }
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || hasReloadedForSW) return;
    hasReloadedForSW = true;
    try {
      window.sessionStorage.setItem('midad_sw_reloaded', currentBuildId);
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  });
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    void updateSW(true);
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    void registration.update().catch(() => {});
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void registration.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

