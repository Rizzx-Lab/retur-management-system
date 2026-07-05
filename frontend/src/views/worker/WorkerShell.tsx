/**
 * WorkerShell — Mobile Worker Layout with 3-Tab Bottom Navigation
 */

import { useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CalendarDays, Scan, Clock } from 'lucide-react';
import { DateTab } from './DateTab';
import { RecentDataTab } from './RecentDataTab';

type ActiveTab = 'date' | 'scan' | 'recent';

export function WorkerShell() {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (location.pathname.startsWith('/worker/scan')) return 'scan';
    if (location.pathname.startsWith('/worker/recent')) return 'recent';
    return 'date';
  });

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

  return (
    <div className="worker-shell">
      <main className="worker-shell__content">
        {activeTab === 'date' && <DateTab />}
        {activeTab === 'recent' && <RecentDataTab />}
      </main>

      <nav className="worker-nav" aria-label="Navigasi utama">
        <button
          type="button"
          className={`worker-nav__tab ${activeTab === 'date' ? 'worker-nav__tab--active' : ''}`}
          onClick={() => handleTabChange('date')}
          aria-label="Tab Tanggal"
          aria-current={activeTab === 'date' ? 'page' : undefined}
        >
          <span className="worker-nav__icon">
            <CalendarDays size={20} strokeWidth={activeTab === 'date' ? 2.5 : 2} />
          </span>
          <span className="worker-nav__label">Tanggal</span>
        </button>

        <button
          type="button"
          className="worker-nav__scan-btn"
          onClick={() => handleTabChange('scan')}
          aria-label="Scan Resi"
        >
          <span className="worker-nav__scan-icon">
            <Scan size={24} strokeWidth={2.5} />
          </span>
        </button>

        <button
          type="button"
          className={`worker-nav__tab ${activeTab === 'recent' ? 'worker-nav__tab--active' : ''}`}
          onClick={() => handleTabChange('recent')}
          aria-label="Tab Data Terbaru"
          aria-current={activeTab === 'recent' ? 'page' : undefined}
        >
          <span className="worker-nav__icon">
            <Clock size={20} strokeWidth={activeTab === 'recent' ? 2.5 : 2} />
          </span>
          <span className="worker-nav__label">Terbaru</span>
        </button>
      </nav>
    </div>
  );
}
