import { isNativeCapacitorApp } from './capacitorBridge';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function triggerVibrate(pattern: number | number[]): void {
  if (!isNativeCapacitorApp() || prefersReducedMotion()) {
    return;
  }
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration permission or hardware errors.
  }
}

/**
 * Tactile feedback helpers strictly gated to the native app shell.
 * Never trigger haptics during scroll; only on intentional selection, primary action, or destructive action.
 */
export const kaioHaptics = {
  selection(): void {
    triggerVibrate(8);
  },
  action(): void {
    triggerVibrate(14);
  },
  destructive(): void {
    triggerVibrate([18, 30, 24]);
  },
};
