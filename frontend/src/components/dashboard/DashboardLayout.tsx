/**
 * DashboardLayout - Desktop shell with sidebar navigation for Atasan dashboard
 * Per design-system.md Section 9: no emoji in nav labels
 *
 * Features hover-to-expand sidebar:
 * - Collapsed (default): icon-only, 64px width
 * - Expanded (hover): full width with labels, overlay content
 */

import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Tag,
  ShoppingBag,
  Truck,
  Package,
  FlaskConical,
  Hash,
  Building2,
  Users,
  LogOut,
  Archive,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const SIDEBAR_COLLAPSED_WIDTH = 64;
const SIDEBAR_EXPANDED_WIDTH = 260;

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/paket', label: 'Data Paket', icon: Archive },
  { to: '/dashboard/brand', label: 'Brand', icon: Tag },
  { to: '/dashboard/platform', label: 'Platform', icon: ShoppingBag },
  { to: '/dashboard/pelanggan', label: 'Pelanggan', icon: UserCircle },
  { to: '/dashboard/ekspedisi', label: 'Ekspedisi', icon: Truck },
  { to: '/dashboard/jenis-shipping', label: 'Jenis Shipping', icon: Package },
  { to: '/dashboard/produk', label: 'Produk', icon: FlaskConical },
  { to: '/dashboard/tabel-kode', label: 'Tabel Kode', icon: Hash },
  { to: '/dashboard/ongkir', label: 'Kota & Ongkir', icon: Building2 },
  { to: '/dashboard/users', label: 'User Management', icon: Users },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleMouseEnter = () => {
    setIsExpanded(true);
  };

  const handleMouseLeave = () => {
    setIsExpanded(false);
  };

  return (
    <div className="dash-layout">
      <aside
        className={`dash-sidebar ${isExpanded ? 'dash-sidebar--expanded' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{ width: isExpanded ? SIDEBAR_EXPANDED_WIDTH : SIDEBAR_COLLAPSED_WIDTH }}
      >
        {/* Brand/Logo Section */}
        <div className="dash-sidebar-brand">
          <svg
            className="dash-sidebar-logo"
            width="32"
            height="32"
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="dashBg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1BC7B5"/>
                <stop offset="100%" stopColor="#0B8577"/>
              </linearGradient>
            </defs>
            <rect width="200" height="200" rx="45" fill="url(#dashBg)"/>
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
          <div className="dash-sidebar-brand-text">
            <span className="dash-sidebar-brand-name">Aaron</span>
            <span className="dash-sidebar-brand-retur">Retur<span className="dash-sidebar-brand-hub">Hub</span></span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="dash-sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `dash-nav-item${isActive ? ' dash-nav-item--active' : ''}`
                }
              >
                <span className="dash-nav-icon">
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="dash-nav-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer with User Info */}
        <div className="dash-sidebar-footer">
          <div className="dash-sidebar-user">
            <span className="dash-sidebar-user-name">{user?.name}</span>
            <span className="dash-sidebar-user-role">{user?.role}</span>
          </div>
          <button onClick={handleLogout} className="dash-sidebar-logout">
            <LogOut size={16} strokeWidth={2} />
            <span className="dash-nav-label">Logout</span>
          </button>
        </div>
      </aside>

      <main
        className="dash-main"
        style={{ marginLeft: SIDEBAR_COLLAPSED_WIDTH }}
      >
        <Outlet />
      </main>
    </div>
  );
}
