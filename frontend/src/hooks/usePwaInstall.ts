/**
 * usePwaInstall — Hook for PWA install prompt detection & lifecycle
 *
 * Responsibilities:
 *  1. Detect if the app is already running as an installed PWA (standalone mode)
 *     — checked on every call so state stays current even if the user installs mid-session.
 *  2. Identify platform (iOS Safari vs Android/Desktop Chrome) to show the right
 *     banner variant.
 *  3. Capture the native `beforeinstallprompt` event on Android/Chrome so our custom
 *     Install button can call `deferredPrompt.prompt()` later.
 *  4. Listen for `appinstalled` to clear the deferred prompt immediately after a
 *     successful install (the standalone check runs every render so the banner will
 *     also auto-hide once the browser updates the display-mode media query).
 *  5. Track whether the banner has been dismissed in the current session via
 *     sessionStorage so it does not re-appear within the same tab session.
 *
 * Rules of Hooks compliance:
 *  All hooks (useState, useEffect, useCallback) are called UNCONDITIONALLY at the
 *  top of this function, in the same order on every render. Conditional logic
 *  (which state value to use, which return object to produce) lives only in the
 *  plain-JS if/else chain AFTER all hook calls.
 *
 * Usage:
 *   const { canInstall, installVariant, deferredPrompt, isStandalone, dismiss } = usePwaInstall();
 *   if (!canInstall) return null;
 *   return <InstallBanner variant={installVariant} deferredPrompt={deferredPrompt} onDismiss={dismiss} />;
 */

import { useState, useEffect, useCallback } from 'react';

// ─── Platform detection (pure function — no hooks) ─────────────────────────────

function detectPlatform(): { isIOS: boolean; isSafari: boolean; isAndroidOrDesktop: boolean } {
  if (typeof window === 'undefined') {
    return { isIOS: false, isSafari: false, isAndroidOrDesktop: false };
  }

  const ua = navigator.userAgent;

  // iOS: iPhone, iPad, iPod  (iPad on iPadOS 13+ reports as "Macintosh" with touch support)
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    // iPad on desktop-like iPadOS Safari
    (/Macintosh/i.test(ua) && ('ontouchstart' in window || navigator.maxTouchPoints > 1));

  // Safari but NOT Chrome/Chromium/Edge/Firefox on any platform
  const isSafari =
    /Safari/i.test(ua) &&
    !/Chrome|CriOS|Edg|FxiOS|OPiOS/i.test(ua) &&
    /AppleWebKit/i.test(ua);

  // Any platform where the browser fires beforeinstallprompt:
  //   • Android Chrome / Samsung Internet / Kiwi
  //   • Desktop Chrome / Edge / Arc / Brave / Opera (non-iOS)
  const isAndroidOrDesktop =
    !isIOS || /Android/i.test(ua);

  return { isIOS, isSafari, isAndroidOrDesktop };
}

// ─── Standalone check (pure function — no hooks) ─────────────────────────────

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const standardStandalone = window.matchMedia('(display-mode: standalone)').matches;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const iosStandalone = (navigator as any).standalone === true;
  return standardStandalone || iosStandalone;
}

// ─── Types ───────────────────────────────────────────────────────────────────

/** Extended BeforeInstallPromptEvent so TypeScript knows about prompt() & userChoice */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaInstallState {
  canInstall: boolean;
  installVariant: 'ios' | 'android-desktop' | null;
  deferredPrompt: BeforeInstallPromptEvent | null;
  isStandalone: boolean;
  dismiss: () => void;
}

const SESSION_KEY = 'pwa-install-dismissed';

// ─── Hook ───────────────────────────────────────────────────────────────────

/**
 * All hooks are called unconditionally at the top.
 * Conditional logic only appears after all hooks below.
 */
export function usePwaInstall(): PwaInstallState {
  // ── Unconditional state hooks (same count every render) ───────────────────

  const platform = detectPlatform();
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sessionDismissed, setSessionDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  // ── Unconditional effect hooks ────────────────────────────────────────────

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const handler = (e: MediaQueryListEvent) => setIsStandalone(e.matches);
    setIsStandalone(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const handler = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('appinstalled', handler);
    return () => window.removeEventListener('appinstalled', handler);
  }, []);

  // ── Unconditional callback hooks (same count every render) ────────────────
  // CRITICAL: These must NOT be inside an if/else — Rules of Hooks violation.

  const dismissForIOS = useCallback(() => {
    setSessionDismissed(true);
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* noop */ }
  }, []);

  const dismissForAndroid = useCallback(() => {
    setSessionDismissed(true);
    setDeferredPrompt(null); // prevent re-showing without page reload
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* noop */ }
  }, []);

  // ── Conditional return (plain JS — no hooks after this point) ────────────
  // React only cares about the hooks above; this is just regular if/else.

  if (isStandalone) {
    return { canInstall: false, installVariant: null, deferredPrompt: null, isStandalone: true, dismiss: () => {} };
  }

  if (platform.isIOS && platform.isSafari) {
    return {
      canInstall: !sessionDismissed,
      installVariant: 'ios',
      deferredPrompt: null,
      isStandalone: false,
      dismiss: dismissForIOS,
    };
  }

  if (deferredPrompt) {
    return {
      canInstall: !sessionDismissed,
      installVariant: 'android-desktop',
      deferredPrompt,
      isStandalone: false,
      dismiss: dismissForAndroid,
    };
  }

  return { canInstall: false, installVariant: null, deferredPrompt: null, isStandalone: false, dismiss: () => {} };
}
