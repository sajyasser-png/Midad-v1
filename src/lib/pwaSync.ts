const PRESERVED_CACHES = new Set(['quran-audio-cache']);

export const APP_BUILD_ID_KEY = 'midad_app_build_id';

export async function clearPWACaches(options?: {
  preserveAudio?: boolean;
  unregisterServiceWorkers?: boolean;
}): Promise<number> {
  const preserveAudio = options?.preserveAudio ?? true;
  const unregisterServiceWorkers = options?.unregisterServiceWorkers ?? false;
  let removedCount = 0;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(
        keys.map(async (key) => {
          if (preserveAudio && PRESERVED_CACHES.has(key)) return;
          const deleted = await window.caches.delete(key);
          if (deleted) removedCount += 1;
        })
      );
    } catch (err) {
      console.warn('Failed to clear PWA caches:', err);
    }
  }

  if (unregisterServiceWorkers && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    } catch (err) {
      console.warn('Failed to unregister service workers:', err);
    }
  }

  return removedCount;
}

export async function syncAppBuildCache(currentBuildId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !currentBuildId) return false;
  try {
    const previousBuildId = window.localStorage.getItem(APP_BUILD_ID_KEY);
    if (previousBuildId === currentBuildId) {
      return false;
    }

    await clearPWACaches({ preserveAudio: true, unregisterServiceWorkers: false });
    window.localStorage.setItem(APP_BUILD_ID_KEY, currentBuildId);

    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update().catch(() => {})));
    }
    return Boolean(previousBuildId);
  } catch (err) {
    console.warn('PWA build cache sync skipped:', err);
    return false;
  }
}

export async function forcePWASyncAndReload(): Promise<void> {
  await clearPWACaches({ preserveAudio: true, unregisterServiceWorkers: true });
  try {
    window.localStorage.removeItem(APP_BUILD_ID_KEY);
    window.sessionStorage.removeItem('midad_sw_reloaded');
  } catch {
    // ignore storage errors
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_sync', Date.now().toString());
  window.location.replace(url.toString());
}
