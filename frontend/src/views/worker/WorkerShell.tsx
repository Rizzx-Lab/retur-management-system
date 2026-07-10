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
      navigate('/worker/scan');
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
          <h1 className="worker-header__title">ReturApp</h1>
          <span className="worker-header__subtitle">Worker</span>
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
