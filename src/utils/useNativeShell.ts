import { useEffect } from 'react';

/**
 * Native app shell signals (Capacitor only — web never calls this).
 * Writes an attribute on <html> that native-app.css reads:
 *  - data-cv-keyboard="open|closed": hides bottom nav + FAB while the soft keyboard is up.
 *    Detected from viewport shrink, not :focus — Android Back closes the keyboard but keeps focus.
 */
export function useNativeShell(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const root = document.documentElement;

    // --- Soft keyboard (WebView resizes on Android: visualViewport / innerHeight shrink) ---
    const vv = window.visualViewport;
    let baseHeight = Math.max(window.innerHeight, vv?.height ?? 0);
    root.dataset.cvKeyboard = 'closed';
    const isTextEntry = (el: Element | null) =>
      !!el &&
      (el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable) ||
        (el instanceof HTMLInputElement &&
          !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file', 'color'].includes(el.type)));
    const onResize = () => {
      const h = Math.min(window.innerHeight, vv?.height ?? window.innerHeight);
      // Grow the baseline on rotation / keyboard close so a shrink is always measured from full height.
      if (h > baseHeight) baseHeight = h;
      const shrunk = baseHeight - h > 140;
      root.dataset.cvKeyboard = shrunk && isTextEntry(document.activeElement) ? 'open' : 'closed';
    };
    const onOrientation = () => {
      baseHeight = 0;
      window.setTimeout(onResize, 250);
    };
    vv?.addEventListener('resize', onResize);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrientation);
    const onFocusOut = () => window.setTimeout(onResize, 120);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      vv?.removeEventListener('resize', onResize);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      document.removeEventListener('focusout', onFocusOut);
      delete root.dataset.cvKeyboard;
    };
  }, [enabled]);
}
