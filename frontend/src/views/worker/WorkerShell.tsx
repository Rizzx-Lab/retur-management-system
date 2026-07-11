/**
 * WorkerShell — Mobile Worker Layout with 3-Tab Bottom Navigation
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DateTab } from './DateTab';
import { RecentDataTab } from './RecentDataTab';

type ActiveTab = 'date' | 'scan' | 'recent';

export function WorkerShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (location.pathname.startsWith('/worker/process')) return 'scan';
    if (location.pathname.startsWith('/worker/scan')) return 'scan';
    if (location.pathname.startsWith('/worker/recent')) return 'recent';
    return 'date';
  });

  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showUserMenu]);

  const handleTabChange = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'scan') {
      navigate('/worker/process');
    } else if (tab === 'recent') {
      navigate('/worker/recent');
    } else {
      navigate('/worker/date');
    }
  }, [navigate]);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="worker-shell">
      {/* Header with user menu */}
      <header className="worker-header">
        <div className="worker-header__brand">
          <svg width="28" height="28" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="workerBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#1BC7B5"/>
                <stop offset="100%" stop-color="#0B8577"/>
              </linearGradient>
            </defs>
            <rect width="200" height="200" rx="45" fill="url(#workerBg)"/>
            <g fill="none" stroke="#FFFFFF" stroke-linecap="round" opacity="0.85">
              <path d="M100 40 A60 60 0 0 1 155 75" stroke-width="5"/>
              <path d="M159 118 A60 60 0 0 1 129 162" stroke-width="5"/>
              <path d="M70 160 A60 60 0 0 1 42 108" stroke-width="5"/>
            </g>
            <circle cx="100" cy="40" r="7" fill="#FFFFFF"/>
            <circle cx="159" cy="118" r="7" fill="#FFFFFF"/>
            <circle cx="70" cy="160" r="7" fill="#FFFFFF"/>
            <path d="M42 108 A60 60 0 0 1 60 66" fill="none" stroke="#FF7A55" stroke-width="6" stroke-linecap="round"/>
            <path d="M60 66 l-3 12 l-13 -4 Z" fill="#FF7A55"/>
            <circle cx="100" cy="100" r="34" fill="#FFFFFF"/>
            <g transform="translate(82, 83)">
              <path d="M0 9 L17 0 L34 9 L34 30 L17 39 L0 30 Z" fill="none" stroke="#0B8577" stroke-width="3.5" stroke-linejoin="round"/>
              <path d="M0 9 L17 18 L34 9 M17 18 L17 39" fill="none" stroke="#0B8577" stroke-width="3.5" stroke-linejoin="round"/>
            </g>
          </svg>
          <div className="worker-header__title-group">
            <h1 className="worker-header__title">Aaron</h1>
            <h1 className="worker-header__subtitle-brand">Retur<span className="worker-header__hub">Hub</span></h1>
          </div>
          <span className="worker-header__company">PT AARON INNOVATION INDONESIA</span>
        </div>
        <div className="worker-header__actions" ref={menuRef}>
          {/* Notifications button placeholder */}
          <button
            type="button"
            className="worker-header__notifications-btn"
            aria-label="Notifikasi"
          >
            <span className="material-symbols-outlined">notifications</span>
          </button>

          {/* User avatar button */}
          <button
            type="button"
            className="worker-header__user-btn"
            onClick={() => setShowUserMenu(!showUserMenu)}
            aria-label="Menu pengguna"
            aria-expanded={showUserMenu}
          >
            <span className="material-symbols-outlined">person</span>
          </button>

          {showUserMenu && (
            <div className="worker-user-menu">
              <div className="worker-user-menu__header">
                <div className="worker-user-menu__info">
                  <span className="worker-user-menu__name">{user?.name}</span>
                  <span className="worker-user-menu__role">{user?.role?.replace('_', ' ')}</span>
                </div>
                <button
                  type="button"
                  className="worker-user-menu__close"
                  onClick={() => setShowUserMenu(false)}
                  aria-label="Tutup"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <div className="worker-user-menu__divider" />
              <button
                type="button"
                className="worker-user-menu__logout"
                onClick={handleLogout}
              >
                <span className="material-symbols-outlined">logout</span>
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="worker-shell__content">
        {activeTab === 'date' && <DateTab />}
        {activeTab === 'recent' && <RecentDataTab />}
      </main>

      {/* Bottom Navigation Bar - FAB Style */}
      <nav className="worker-nav" aria-label="Navigasi utama">
        {/* Tanggal Tab */}
        <button
          type="button"
          className={`worker-nav__tab ${activeTab === 'date' ? 'worker-nav__tab--active' : ''}`}
          onClick={() => handleTabChange('date')}
          aria-label="Tab Tanggal"
          aria-current={activeTab === 'date' ? 'page' : undefined}
        >
          <span className="material-symbols-outlined worker-nav__icon">calendar_today</span>
          <span className="worker-nav__label">Tanggal</span>
        </button>

        {/* FAB Scan Button - Elevated & Prominent */}
        <div className="worker-nav__fab-wrapper">
          <button
            type="button"
            className="worker-nav__fab"
            onClick={() => handleTabChange('scan')}
            aria-label="Scan Resi"
          >
            <span className="material-symbols-outlined worker-nav__fab-icon">qr_code_scanner</span>
          </button>
          <span className="worker-nav__fab-label">Scan</span>
        </div>

        {/* Terbaru Tab */}
        <button
          type="button"
          className={`worker-nav__tab ${activeTab === 'recent' ? 'worker-nav__tab--active' : ''}`}
          onClick={() => handleTabChange('recent')}
          aria-label="Tab Data Terbaru"
          aria-current={activeTab === 'recent' ? 'page' : undefined}
        >
          <span className="material-symbols-outlined worker-nav__icon">history</span>
          <span className="worker-nav__label">Terbaru</span>
        </button>
      </nav>
    </div>
  );
}
