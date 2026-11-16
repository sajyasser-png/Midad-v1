export const getSurahDisplayName = (name: string) => {
  if (!name || typeof name !== 'string') return '';
  return name.includes('سورة') || name.includes('سُورَة') ? name : `سورة ${name}`;
};

export const safeLocalStorageGet = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.error("Failed to read from localStorage:", e);
    return null;
  }
};

export const safeLocalStorageSet = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error("Failed to save to localStorage:", e);
    if ((e as DOMException)?.name === 'QuotaExceededError') {
      try {
        // Selectively prune large expendable cache entries instead of wiping API keys and settings
        const expendablePrefixes = ['dynamic_models_', 'image_gen_history_', 'midad_sessions', 'ai_chat_history', 'spiritual_activity_logs'];
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && expendablePrefixes.some(prefix => k.startsWith(prefix)) && k !== key) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => localStorage.removeItem(k));
        localStorage.setItem(key, value);
      } catch (retryErr) {
        console.warn("Quota retry failed for key:", key, retryErr);
      }
    }
  }
};

export const safeCopyText = async (text: string): Promise<boolean> => {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    console.warn("Clipboard API failed:", e);
  }
  return false;
};

export const safeBase64ToUint8Array = (base64: string): Uint8Array => {
  const normalized = (base64 || '')
    .trim()
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/\s+/g, '');
  const padLen = normalized.length % 4;
  const padded = padLen === 0 ? normalized : normalized + '='.repeat(4 - padLen);
  const binaryString = atob(padded);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

