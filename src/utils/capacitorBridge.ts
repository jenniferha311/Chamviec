import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const BRAND_STATUS_BAR_COLOR = '#0F766E';

let bridgeInitialized = false;

const DEV_NATIVE_PREVIEW_KEY = 'cv_native_preview';
export const KAIO_GLASS_STORAGE_KEY = 'cv_kaio_glass';

const kaioGlassListeners = new Set<(enabled: boolean) => void>();

/**
 * Reads the persisted Kaio Liquid Glass preference (defaults to enabled).
 */
export function getKaioGlassEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(KAIO_GLASS_STORAGE_KEY);
    return raw !== 'off' && raw !== 'false' && raw !== '0';
  } catch {
    return true;
  }
}

/**
 * Persists the Kaio Liquid Glass preference, updates `data-kaio-glass`, and notifies subscribers.
 */
export function setKaioGlassEnabled(enabled: boolean): void {
  const value = enabled ? 'on' : 'off';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KAIO_GLASS_STORAGE_KEY, value);
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.kaioGlass = value;
  }
  kaioGlassListeners.forEach((listener) => {
    try {
      listener(enabled);
    } catch {
      // Isolate subscriber failures.
    }
  });
}

/**
 * Subscribes to changes in the Kaio Liquid Glass preference.
 */
export function subscribeKaioGlass(listener: (enabled: boolean) => void): () => void {
  kaioGlassListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      kaioGlassListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === KAIO_GLASS_STORAGE_KEY) {
      const enabled = getKaioGlassEnabled();
      if (typeof document !== 'undefined' && isNativeCapacitorApp()) {
        document.documentElement.dataset.kaioGlass = enabled ? 'on' : 'off';
      }
      listener(enabled);
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    kaioGlassListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * DEV-only: `?native=1` previews the native app shell (UI + behaviour) in a normal browser,
 * `?native=0` turns it off again. Never active in production builds.
 */
function isDevNativePreview(): boolean {
  // import.meta.env is undefined outside Vite (e.g. node/tsx tests)
  if (!import.meta.env?.DEV || typeof window === 'undefined') return false;
  try {
    const flag = new URLSearchParams(window.location.search).get('native');
    if (flag === '1') sessionStorage.setItem(DEV_NATIVE_PREVIEW_KEY, '1');
    if (flag === '0') sessionStorage.removeItem(DEV_NATIVE_PREVIEW_KEY);
    return sessionStorage.getItem(DEV_NATIVE_PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

/** True inside the Android/iOS app (or the DEV `?native=1` preview). Web stays false. */
export function isNativeCapacitorApp(): boolean {
  return Capacitor.isNativePlatform() || isDevNativePreview();
}

export function initCapacitorBridge(): void {
  if (typeof window !== 'undefined' && isNativeCapacitorApp()) {
    document.documentElement.dataset.kaioGlass = getKaioGlassEnabled() ? 'on' : 'off';
  }
  if (typeof window !== 'undefined' && !Capacitor.isNativePlatform() && isDevNativePreview()) {
    document.documentElement.classList.add('capacitor-native');
  }
  if (bridgeInitialized || typeof window === 'undefined' || !Capacitor.isNativePlatform()) {
    return;
  }
  bridgeInitialized = true;

  document.documentElement.classList.add('capacitor-native');
  document.documentElement.dataset.capacitorPlatform = Capacitor.getPlatform();
  document.documentElement.dataset.kaioGlass = getKaioGlassEnabled() ? 'on' : 'off';

  // Configure native status bar to match CHẠM VIỆC branding without overlapping WebView content.
  void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  void StatusBar.setBackgroundColor({ color: BRAND_STATUS_BAR_COLOR }).catch(() => {});
  void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});

  // Hide the native splash screen cleanly once the first React frame has painted.
  const hideSplash = () => {
    void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
  };
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(hideSplash);
    });
  } else {
    hideSplash();
  }

  // Handle Android hardware Back button cooperatively with App.tsx via cancelable `chamviec:back`.
  void App.addListener('backButton', ({ canGoBack }) => {
    const backEvent = new CustomEvent('chamviec:back', { cancelable: true });
    window.dispatchEvent(backEvent);
    if (backEvent.defaultPrevented) {
      return;
    }

    const shouldHistoryBack =
      typeof canGoBack === 'boolean'
        ? canGoBack && window.history.length > 1
        : window.history.length > 1;
    if (shouldHistoryBack) {
      window.history.back();
      return;
    }

    void App.exitApp().catch(() => {});
  }).catch(() => {});

  // Open external target="_blank" links via Android Custom Tabs (@capacitor/browser)
  // while leaving internal routes, mailto/tel links, and embedded YouTube iframes untouched.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!anchor) {
      return;
    }

    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
      return;
    }

    const isExternalTarget =
      anchor.target === '_blank' || anchor.rel.split(/\s+/).includes('external');
    if (!isExternalTarget) {
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }

    if (
      (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
      parsedUrl.origin === window.location.origin
    ) {
      return;
    }

    event.preventDefault();
    void Browser.open({
      url: parsedUrl.href,
      toolbarColor: BRAND_STATUS_BAR_COLOR,
    }).catch(() => {
      window.open(parsedUrl.href, '_blank', 'noopener,noreferrer');
    });
  });
}
