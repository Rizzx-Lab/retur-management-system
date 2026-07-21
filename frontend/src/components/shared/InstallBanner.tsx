/**
 * InstallBanner — Custom PWA install prompt banner
 *
 * Two variants:
 *  1. 'ios'        — manual instructions for iOS Safari (no native prompt)
 *  2. 'android-desktop' — "Install" button that triggers the captured BeforeInstallPromptEvent
 *
 * The hook (`usePwaInstall`) controls visibility: this component only renders
 * when the hook reports `canInstall: true`.
 *
 * Placement: fixed at the top of the viewport (above the sticky worker header),
 * stacking above everything else via z-index.
 *
 * Dismisses via sessionStorage — re-appears on new tab/session as long as the
 * app is not installed.
 */

import { useCallback } from 'react';
import type { BeforeInstallPromptEvent } from '../../hooks/usePwaInstall';

interface InstallBannerProps {
  /** Which variant to render */
  variant: 'ios' | 'android-desktop';
  /** The captured beforeinstallprompt event (only non-null for android-desktop variant) */
  deferredPrompt: BeforeInstallPromptEvent | null;
  /** Called when the user dismisses the banner (X button or Install button) */
  onDismiss: () => void;
}

// ─── iOS variant ──────────────────────────────────────────────────────────────

function IosInstallBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="pwa-banner pwa-banner--ios" role="complementary" aria-label="Petunjuk instalasi aplikasi">
      <div className="pwa-banner__inner">
        {/* App icon */}
        <div className="pwa-banner__icon" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="bannerIconBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1BC7B5"/>
                <stop offset="100%" stopColor="#0B8577"/>
              </linearGradient>
            </defs>
            <rect width="200" height="200" rx="45" fill="url(#bannerIconBg)"/>
            <g fill="none" stroke="#FFFFFF" strokeLinecap="round" opacity="0.85">
              <path d="M100 40 A60 60 0 0 1 155 75" strokeWidth="5"/>
              <path d="M159 118 A60 60 0 0 1 129 162" strokeWidth="5"/>
              <path d="M70 160 A60 60 0 0 1 42 108" strokeWidth="5"/>
            </g>
            <circle cx="100" cy="40" r="7" fill="#FFFFFF"/>
            <circle cx="159" cy="118" r="7" fill="#FFFFFF"/>
            <circle cx="70" cy="160" r="7" fill="#FFFFFF"/>
            <path d="M42 108 A60 60 0 0 1 60 66" fill="none" stroke="#FF7A55" strokeWidth="6" strokeLinecap="round"/>
            <path d="M60 66 l-3 12 l-13 -4 Z" fill="#FF7A55"/>
            <circle cx="100" cy="100" r="34" fill="#FFFFFF"/>
            <g transform="translate(82, 83)">
              <path d="M0 9 L17 0 L34 9 L34 30 L17 39 L0 30 Z" fill="none" stroke="#0B8577" strokeWidth="3.5" strokeLinejoin="round"/>
              <path d="M0 9 L17 18 L34 9 M17 18 L17 39" fill="none" stroke="#0B8577" strokeWidth="3.5" strokeLinejoin="round"/>
            </g>
          </svg>
        </div>

        {/* Text content */}
        <div className="pwa-banner__text">
          <p className="pwa-banner__headline">Pasang aplikasi di layar utama</p>
          <p className="pwa-banner__subtext">
            <ShareIcon />
            {' '}Tekan tombol Share lalu pilih{' '}
            <strong>&quot;Tambah ke Layar Utama&quot;</strong>
          </p>
        </div>

        {/* Dismiss button */}
        <button
          type="button"
          className="pwa-banner__close"
          onClick={onDismiss}
          aria-label="Tutup"
        >
          <span className="material-symbols-outlined pwa-banner__close-icon">close</span>
        </button>
      </div>
    </div>
  );
}

// ─── Android / Desktop variant ───────────────────────────────────────────────

function AndroidDesktopBanner({
  deferredPrompt,
  onDismiss,
}: {
  deferredPrompt: BeforeInstallPromptEvent;
  onDismiss: () => void;
}) {
  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return;

    // Show the browser's native install dialog
    await deferredPrompt.prompt();

    // Await the user's choice (accepted or dismissed)
    const { outcome } = await deferredPrompt.userChoice;

    // The hook clears deferredPrompt on dismiss/accept, but be safe:
    if (outcome === 'accepted' || outcome === 'dismissed') {
      onDismiss();
    }
  }, [deferredPrompt, onDismiss]);

  return (
    <div className="pwa-banner pwa-banner--android" role="complementary" aria-label="Pasang aplikasi">
      <div className="pwa-banner__inner">
        {/* App icon */}
        <div className="pwa-banner__icon" aria-hidden="true">
          <svg width="40" height="40" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="bannerIconBg2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1BC7B5"/>
                <stop offset="100%" stopColor="#0B8577"/>
              </linearGradient>
            </defs>
            <rect width="200" height="200" rx="45" fill="url(#bannerIconBg2)"/>
            <g fill="none" stroke="#FFFFFF" strokeLinecap="round" opacity="0.85">
              <path d="M100 40 A60 60 0 0 1 155 75" strokeWidth="5"/>
              <path d="M159 118 A60 60 0 0 1 129 162" strokeWidth="5"/>
              <path d="M70 160 A60 60 0 0 1 42 108" strokeWidth="5"/>
            </g>
            <circle cx="100" cy="40" r="7" fill="#FFFFFF"/>
            <circle cx="159" cy="118" r="7" fill="#FFFFFF"/>
            <circle cx="70" cy="160" r="7" fill="#FFFFFF"/>
            <path d="M42 108 A60 60 0 0 1 60 66" fill="none" stroke="#FF7A55" strokeWidth="6" strokeLinecap="round"/>
            <path d="M60 66 l-3 12 l-13 -4 Z" fill="#FF7A55"/>
            <circle cx="100" cy="100" r="34" fill="#FFFFFF"/>
            <g transform="translate(82, 83)">
              <path d="M0 9 L17 0 L34 9 L34 30 L17 39 L0 30 Z" fill="none" stroke="#0B8577" strokeWidth="3.5" strokeLinejoin="round"/>
              <path d="M0 9 L17 18 L34 9 M17 18 L17 39" fill="none" stroke="#0B8577" strokeWidth="3.5" strokeLinejoin="round"/>
            </g>
          </svg>
        </div>

        {/* Text content */}
        <div className="pwa-banner__text">
          <p className="pwa-banner__headline">Pasang Sistem Retur</p>
          <p className="pwa-banner__subtext">Akses lebih cepat langsung dari layar utama</p>
        </div>

        {/* Actions */}
        <div className="pwa-banner__actions">
          <button
            type="button"
            className="pwa-banner__install-btn"
            onClick={handleInstall}
            aria-label="Pasang aplikasi"
          >
            Pasang
          </button>
          <button
            type="button"
            className="pwa-banner__close"
            onClick={onDismiss}
            aria-label="Tutup"
          >
            <span className="material-symbols-outlined pwa-banner__close-icon">close</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Share icon (iOS Share button visual) ────────────────────────────────────

function ShareIcon() {
  return (
    // iOS share icon — square with upward arrow
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{ verticalAlign: 'middle', flexShrink: 0 }}
      aria-hidden="true"
    >
      <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/>
    </svg>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export function InstallBanner({ variant, deferredPrompt, onDismiss }: InstallBannerProps) {
  if (variant === 'ios') {
    return <IosInstallBanner onDismiss={onDismiss} />;
  }

  if (variant === 'android-desktop' && deferredPrompt) {
    return <AndroidDesktopBanner deferredPrompt={deferredPrompt} onDismiss={onDismiss} />;
  }

  // Nothing to render while deferredPrompt is null on android-desktop
  return null;
}
