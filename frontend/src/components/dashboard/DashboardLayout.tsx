/**
 * DashboardLayout - Desktop shell with sidebar navigation for Atasan dashboard
 * Per design-system.md Section 9: no emoji in nav labels
 */

import { NavLink, Outlet } from 'react-router-dom';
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
  AlertTriangle,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/brand', label: 'Brand', icon: Tag },
  { to: '/dashboard/platform', label: 'Platform', icon: ShoppingBag },
  { to: '/dashboard/ekspedisi', label: 'Ekspedisi', icon: Truck },
  { to: '/dashboard/jenis-shipping', label: 'Jenis Shipping', icon: Package },
  { to: '/dashboard/produk', label: 'Produk', icon: FlaskConical },
  { to: '/dashboard/tabel-kode', label: 'Tabel Kode', icon: Hash },
  { to: '/dashboard/ongkir', label: 'Ongkir Kota', icon: Building2 },
  { to: '/dashboard/users', label: 'User Management', icon: Users },
];

export function DashboardLayout() {
  return (
    <div className="dash-layout">
      <aside className="dash-sidebar">
        <div className="dash-sidebar-brand">
          <span className="dash-sidebar-brand-icon">
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M11 2L3 8v12h6v-6h4v6h6V8L11 2z" fill="currentColor" />
            </svg>
          </span>
          Retur Admin
        </div>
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
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="dash-sidebar-footer">
          <span className="dash-sidebar-note">
            <AlertTriangle size={12} strokeWidth={2} style={{ display: 'inline', marginRight: 4 }} />
            Auth belum diimplementasi
          </span>
        </div>
      </aside>

      <main className="dash-main">
        <Outlet />
      </main>
    </div>
  );
}
