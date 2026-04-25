import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  ChartBar, Package, UsersThree, LinkSimple, ShoppingCart,
  FileText, ClipboardText, Bell, Wallet, ChartLine,
  CaretRight, Cube
} from '@phosphor-icons/react';

const modules = [
  {
    key: 'procurement',
    label: 'Procurement',
    icon: ShoppingCart,
    pages: [
      { path: '/dashboard',         label: 'Dashboard' },
      { path: '/purchase-request',  label: 'Purchase Request' },
      { path: '/purchase-orders',   label: 'Purchase Order' },
      { path: '/products',          label: 'Products' },
    ]
  },
  {
    key: 'tracker',
    label: 'Purchase Tracker',
    icon: ClipboardText,
    pages: [
      { path: '/purchase-tracker', label: 'Purchase Tracker' }
    ]
  },
  {
    key: 'vendor',
    label: 'Vendor',
    icon: UsersThree,
    pages: [
      { path: '/vendors',         label: 'Vendor Details' },
      { path: '/vendor-products', label: 'Vendor Product' },
      { path: '/vendor-mapping',  label: 'Vendor Mapping' }
    ]
  },
  {
    key: 'reports',
    label: 'Reports',
    icon: ChartLine,
    pages: [
      { path: '/vendor-ledger', label: 'Vendor Ledger' },
      { path: '/po-ledger',     label: 'PO Ledger' },
      { path: '/po-reports',    label: 'PO Reports' }
    ]
  }
];

const findActiveModule = (pathname) =>
  modules.find(m => m.pages.some(p => p.path === pathname)) || modules[0];

export const Layout = () => {
  const location = useLocation();
  const activeModule = findActiveModule(location.pathname);
  const activePage = activeModule.pages.find(p => p.path === location.pathname) || activeModule.pages[0];
  const showTabBar = activeModule.pages.length > 1;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#F1F5F9' }}>

      {/* ── Sidebar — modules only ─────────────────────────── */}
      <aside
        className="flex flex-col flex-shrink-0 overflow-y-auto"
        style={{
          width: '232px',
          background: '#0F172A',
          borderRight: '1px solid rgba(255,255,255,0.06)'
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 mb-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #3B82F6, #6366F1)' }}
          >
            <Cube size={18} weight="fill" className="text-white" />
          </div>
          <div>
            <span className="text-white font-bold text-sm tracking-tight block" style={{ fontFamily: 'Chivo, sans-serif', letterSpacing: '-0.01em' }}>
              ProcureSync
            </span>
            <span className="text-xs" style={{ color: '#475569' }}>ERP Platform</span>
          </div>
        </div>

        {/* Modules */}
        <nav className="flex-1 px-3 py-4">
          <p className="text-xs font-semibold uppercase tracking-widest px-3 mb-3" style={{ color: '#334155', letterSpacing: '0.12em' }}>
            Modules
          </p>
          {modules.map(mod => {
            const Icon = mod.icon;
            const isActive = mod.key === activeModule.key;
            const dest = mod.pages[0].path;
            return (
              <Link
                key={mod.key}
                to={dest}
                data-testid={`nav-module-${mod.key}`}
                className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} weight={isActive ? 'fill' : 'regular'} style={{ flexShrink: 0 }} />
                <span>{mod.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Profile */}
        <div className="px-3 py-4" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.05)' }}>
            <img
              src="https://images.unsplash.com/photo-1544723495-432537d12f6c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzN8MHwxfHNlYXJjaHwxfHxjb3Jwb3JhdGUlMjBhdmF0YXJ8ZW58MHx8fHwxNzc1NzM0OTAyfDA&ixlib=rb-4.1.0&q=85"
              alt="User"
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              style={{ border: '1.5px solid rgba(255,255,255,0.15)' }}
            />
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">Admin User</p>
              <p className="text-xs truncate" style={{ color: '#64748B' }}>Purchase Manager</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Right panel ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Header */}
        <header
          className="flex items-center justify-between flex-shrink-0 px-8"
          style={{
            height: '60px',
            background: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
          }}
        >
          <div className="flex items-center gap-2 text-sm">
            <span style={{ color: '#94A3B8', fontWeight: 500 }}>ProcureSync</span>
            <CaretRight size={13} style={{ color: '#CBD5E1' }} />
            <span style={{ color: '#475569', fontWeight: 500 }}>{activeModule.label}</span>
            {showTabBar && (
              <>
                <CaretRight size={13} style={{ color: '#CBD5E1' }} />
                <span style={{ color: '#0F172A', fontWeight: 600 }}>{activePage.label}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              className="relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors"
              style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
            >
              <Bell size={18} style={{ color: '#64748B' }} />
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                style={{ background: '#3B82F6', boxShadow: '0 0 0 1.5px white' }}
              />
            </button>

            <div className="flex items-center gap-2.5 pl-3" style={{ borderLeft: '1px solid #E2E8F0' }}>
              <img
                src="https://images.unsplash.com/photo-1544723495-432537d12f6c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzN8MHwxfHNlYXJjaHwxfHxjb3Jwb3JhdGUlMjBhdmF0YXJ8ZW58MHx8fHwxNzc1NzM0OTAyfDA&ixlib=rb-4.1.0&q=85"
                alt="User"
                className="w-8 h-8 rounded-full object-cover"
                style={{ border: '2px solid #E2E8F0' }}
              />
              <div className="hidden sm:block">
                <p className="text-xs font-semibold" style={{ color: '#0F172A' }}>Admin User</p>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Manager</p>
              </div>
            </div>
          </div>
        </header>

        {/* Top tab bar — sub-pages of active module */}
        {showTabBar && (
          <div
            className="flex items-center gap-1 px-8 flex-shrink-0 overflow-x-auto"
            style={{
              background: '#FFFFFF',
              borderBottom: '1px solid #E2E8F0',
              height: '46px'
            }}
            data-testid="module-tabbar"
          >
            {activeModule.pages.map(p => {
              const isActive = p.path === location.pathname;
              return (
                <Link
                  key={p.path}
                  to={p.path}
                  data-testid={`tab-${p.label.toLowerCase().replace(/\s+/g, '-')}`}
                  className="relative inline-flex items-center px-4 h-full text-sm font-semibold transition-colors"
                  style={{
                    color: isActive ? '#1D4ED8' : '#64748B',
                    borderBottom: isActive ? '2px solid #2563EB' : '2px solid transparent'
                  }}
                >
                  {p.label}
                </Link>
              );
            })}
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 overflow-auto" style={{ background: '#F1F5F9' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};
