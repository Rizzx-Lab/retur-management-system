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
 * Usage:
 *   const { canInstall, installVariant, deferredPrompt, isStandalone, dismiss } = usePwaInstall();
 *
 *   // render only when canInstall is true
 *   if (!canInstall) return null;
 *   return <InstallBanner variant={installVariant} deferredPrompt={deferredPrompt} onDismiss={dismiss} />;
 */

import { useState, useEffect, useCallback } from 'react';

// ─── Platform detection ────────────────────────────────────────────────────────

function detectPlatform(): { isIOS: boolean; isSafari: boolean; isAndroidOrDesktop: boolean } {
  if (typeof window === 'undefined') {
    return { isIOS: false, isSafari: false, isAndroidOrDesktop: false };
  }

  const ua = navigator.userAgent;

  // iOS: iPhone, iPad, iPod  (iPad on iPadOS 13+ reports as "Macintosh" with touch capability)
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
  //   • Desktop Firefox does NOT fire it — but that's fine, we only
  //     claim "AndroidOrDesktop" here; the actual `deferredPrompt !== null`
  //     guard is what ultimately gates the banner.
  const isAndroidOrDesktop =
    !isIOS || /Android/i.test(ua);

  return { isIOS, isSafari, isAndroidOrDesktop };
}

// ─── Standalone check ─────────────────────────────────────────────────────────

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;

  // Standard: Chrome on Android / desktop
  const standardStandalone = window.matchMedia('(display-mode: standalone)').matches;

  // iOS Safari proprietary flag
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const iosStandalone = (navigator as any).standalone === true;

  return standardStandalone || iosStandalone;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export interface PwaInstallState {
  /** True when the banner should be shown at all */
  canInstall: boolean;
  /** 'ios' | 'android-desktop' — determines which banner variant to render */
  installVariant: 'ios' | 'android-desktop' | null;
  /** The captured beforeinstallprompt event — call prompt() on it */
  deferredPrompt: BeforeInstallPromptEvent | null;
  /** True when the app is already installed (standalone mode) */
  isStandalone: boolean;
  /** Call to dismiss the banner for the current session */
  dismiss: () => void;
}

/** Extended BeforeInstallPromptEvent so TypeScript knows about prompt() & userChoice */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

const SESSION_KEY = 'pwa-install-dismissed';

export function usePwaInstall(): PwaInstallState {
  const platform = detectPlatform();
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sessionDismissed, setSessionDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      // sessionStorage unavailable (private browsing edge case)
      return false;
    }
  });

  // ── Update standalone status whenever the display-mode media query changes ──
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const handler = (e: MediaQueryListEvent) => setIsStandalone(e.matches);
    setIsStandalone(mq.matches); // current value on mount
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // ── Capture beforeinstallprompt ───────────────────────────────────────────
  useEffect(() => {
    const handler = (e: Event) => {
      // Prevent the browser's own mini-infobar from appearing
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // ── Clear deferredPrompt after a successful install ───────────────────────
  useEffect(() => {
    const handler = () => {
      setDeferredPrompt(null);
      // isStandalone will flip to true on the next render via the mq listener
      setIsStandalone(true);
    };
    window.addEventListener('appinstalled', handler);
    return () => window.removeEventListener('appinstalled', handler);
  }, []);

  // ── Determine which banner variant to show ─────────────────────────────────
  // Never show if already installed
  if (isStandalone) {
    return { canInstall: false, installVariant: null, deferredPrompt: null, isStandalone: true, dismiss: () => {} };
  }

  // iOS Safari: show manual instructions banner
  if (platform.isIOS && platform.isSafari) {
    const dismiss = useCallback(() => {
      setSessionDismissed(true);
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* noop */ }
    }, []);
    return {
      canInstall: !sessionDismissed,
      installVariant: 'ios',
      deferredPrompt: null,
      isStandalone: false,
      dismiss,
    };
  }

  // Android / Desktop Chrome/Edge/etc.: show the real install banner
  // (deferredPrompt will be null before the browser fires the event — that's fine,
  // the component will render nothing until the event arrives)
  if (deferredPrompt) {
    const dismiss = useCallback(() => {
      setSessionDismissed(true);
      setDeferredPrompt(null); // clear so a new prompt won't appear without page reload
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* noop */ }
    }, []);
    return {
      canInstall: !sessionDismissed,
      installVariant: 'android-desktop',
      deferredPrompt,
      isStandalone: false,
      dismiss,
    };
  }

  // All other cases: Chrome on iOS, Firefox on desktop, etc. — no useful action
  return { canInstall: false, installVariant: null, deferredPrompt: null, isStandalone: false, dismiss: () => {} };
}
