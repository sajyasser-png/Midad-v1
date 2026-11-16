import { useState, useEffect, useCallback } from 'react';
import { safeLocalStorageSet, safeLocalStorageGet } from '../lib/utils';

export type ThemeMode = 'system' | 'light' | 'dark';
export type UIStyle = 'system' | 'classic';

function normalizeStoredTheme(raw: string | null | undefined): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  if (raw === 'auto') return 'system';
  return 'system';
}

function normalizeStoredUIStyle(raw: string | null | undefined): UIStyle {
  return raw === 'classic' ? 'classic' : 'system';
}

export function getSystemPrefersDark(): boolean {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

function resolveCanvasMetaColor(fallbackDark: boolean, uiStyle: UIStyle): string {
  if (uiStyle === 'classic') {
    return fallbackDark ? '#0c0a09' : '#fdf8ee';
  }
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return fallbackDark ? '#121212' : '#ffffff';
    }
    const target = document.body || document.documentElement;
    const bg = window.getComputedStyle(target).backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
      return bg;
    }
  } catch {
    // ignore
  }
  return fallbackDark ? '#121212' : '#ffffff';
}

export function applyThemeToDOM(mode: ThemeMode, uiStyle: UIStyle = 'system'): boolean {
  if (typeof document === 'undefined') return false;
  const root = document.documentElement;
  const prefersDark = getSystemPrefersDark();
  const resolvedDark = mode === 'dark' || (mode === 'system' && prefersDark);

  root.classList.remove('system', 'light', 'dark', 'classic-theme');
  root.classList.add(mode);
  if (resolvedDark) {
    root.classList.add('dark');
  }
  if (uiStyle === 'classic') {
    root.classList.add('classic-theme');
  }

  root.setAttribute('data-ui-style', uiStyle);

  if (mode === 'system') {
    root.style.colorScheme = uiStyle === 'classic' ? (resolvedDark ? 'dark' : 'light') : 'light dark';
    root.removeAttribute('data-theme');
    root.setAttribute('data-system-theme', resolvedDark ? 'dark' : 'light');
  } else {
    root.style.colorScheme = mode;
    root.setAttribute('data-theme', mode);
    root.removeAttribute('data-system-theme');
  }

  // Sync dynamic browser chrome theme-color & iOS status bar
  const dynamicMeta = document.getElementById('dynamic-theme-color') || document.querySelector('meta[name="theme-color"]:not([media])');
  if (dynamicMeta) {
    dynamicMeta.setAttribute('content', resolveCanvasMetaColor(resolvedDark, uiStyle));
  }
  const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (appleMeta) {
    appleMeta.setAttribute('content', resolvedDark ? 'black-translucent' : 'default');
  }

  return resolvedDark;
}

export const useTheme = () => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = safeLocalStorageGet('theme') || safeLocalStorageGet('themeMode');
    return normalizeStoredTheme(saved);
  });

  const [uiStyle, setUIStyleState] = useState<UIStyle>(() => {
    return normalizeStoredUIStyle(safeLocalStorageGet('ui_style'));
  });

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = normalizeStoredTheme(safeLocalStorageGet('theme') || safeLocalStorageGet('themeMode'));
    return saved === 'dark' || (saved === 'system' && getSystemPrefersDark());
  });

  const setTheme = useCallback((newMode: ThemeMode) => {
    const normalized = normalizeStoredTheme(newMode);
    safeLocalStorageSet('theme', normalized);
    safeLocalStorageSet('themeMode', normalized);
    const currentStyle = normalizeStoredUIStyle(safeLocalStorageGet('ui_style'));
    const resolvedDark = applyThemeToDOM(normalized, currentStyle);
    setThemeModeState(normalized);
    setIsDarkMode(resolvedDark);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('theme_mode_changed', { detail: { mode: normalized, isDark: resolvedDark, uiStyle: currentStyle } }));
    }
  }, []);

  const setUIStyle = useCallback((newStyle: UIStyle) => {
    const normalizedStyle = normalizeStoredUIStyle(newStyle);
    safeLocalStorageSet('ui_style', normalizedStyle);
    const currentMode = normalizeStoredTheme(safeLocalStorageGet('theme') || safeLocalStorageGet('themeMode'));
    const resolvedDark = applyThemeToDOM(currentMode, normalizedStyle);
    setUIStyleState(normalizedStyle);
    setIsDarkMode(resolvedDark);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('theme_mode_changed', { detail: { mode: currentMode, isDark: resolvedDark, uiStyle: normalizedStyle } }));
    }
  }, []);

  const toggleUIStyle = useCallback(() => {
    const nextStyle: UIStyle = uiStyle === 'system' ? 'classic' : 'system';
    setUIStyle(nextStyle);
  }, [uiStyle, setUIStyle]);

  useEffect(() => {
    const resolvedDark = applyThemeToDOM(themeMode, uiStyle);
    setIsDarkMode(resolvedDark);

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const contrastQuery = window.matchMedia('(prefers-contrast: more)');

    const handleSystemChange = (e: MediaQueryListEvent) => {
      if (themeMode === 'system' || document.documentElement.classList.contains('system')) {
        const nextDark = e.matches;
        applyThemeToDOM('system', uiStyle);
        setIsDarkMode(nextDark);
      } else {
        applyThemeToDOM(themeMode, uiStyle);
      }
    };

    const handleContrastChange = () => {
      applyThemeToDOM(themeMode, uiStyle);
    };

    const handleCustomSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.mode) {
        setThemeModeState(detail.mode);
        setIsDarkMode(!!detail.isDark);
      }
      if (detail?.uiStyle) {
        setUIStyleState(detail.uiStyle);
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'theme' || e.key === 'themeMode') {
        const nextMode = normalizeStoredTheme(e.newValue);
        const nextDark = applyThemeToDOM(nextMode, uiStyle);
        setThemeModeState(nextMode);
        setIsDarkMode(nextDark);
      } else if (e.key === 'ui_style') {
        const nextStyle = normalizeStoredUIStyle(e.newValue);
        const nextDark = applyThemeToDOM(themeMode, nextStyle);
        setUIStyleState(nextStyle);
        setIsDarkMode(nextDark);
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    contrastQuery.addEventListener('change', handleContrastChange);
    window.addEventListener('theme_mode_changed', handleCustomSync);
    window.addEventListener('storage', handleStorageSync);

    return () => {
      mediaQuery.removeEventListener('change', handleSystemChange);
      contrastQuery.removeEventListener('change', handleContrastChange);
      window.removeEventListener('theme_mode_changed', handleCustomSync);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [themeMode, uiStyle]);

  const toggleTheme = useCallback(() => {
    const modes: ThemeMode[] = ['system', 'light', 'dark'];
    const currentIndex = modes.indexOf(themeMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setTheme(nextMode);
  }, [themeMode, setTheme]);

  return { themeMode, isDarkMode, setTheme, toggleTheme, uiStyle, setUIStyle, toggleUIStyle };
};
