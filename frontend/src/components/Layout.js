import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useERP } from '../context/ERPContext';
import {
  ChartBar, Package, UsersThree, LinkSimple, ShoppingCart,
  FileText, ClipboardText, Bell, Wallet, ChartLine,
  CaretRight, Cube, GitBranch, BookOpen, Gear,
  WarningCircle, CheckCircle, Clock, ArrowRight, Receipt, Truck
} from '@phosphor-icons/react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';

const hasAny = (hasPermission, permissions) => permissions.some(hasPermission);

const getModules = (hasPermission) => {
  const canAny = (permissions) => permissions.some(hasPermission);
  const baseModules = [];

  if (canAny(['view_dashboard', 'view_pr', 'create_pr', 'edit_pr', 'approve_pr', 'view_purchase_orders', 'create_po', 'edit_po', 'send_po'])) {
    const procurementPages = [
      { path: '/dashboard', label: 'Dashboard', icon: ChartBar, permissions: ['view_dashboard', 'create_pr', 'edit_pr', 'approve_pr', 'create_po', 'edit_po', 'send_po'] },
      { path: '/purchase-request', label: 'Purchase Request', icon: FileText, permissions: ['view_pr', 'create_pr', 'edit_pr', 'approve_pr'] },
      { path: '/purchase-orders', label: 'Purchase Order', icon: ShoppingCart, permissions: ['view_purchase_orders', 'create_po', 'edit_po', 'send_po'] },
      { path: '/products', label: 'Products', icon: Package, permissions: ['view_products'] },
    ].filter(page => hasAny(hasPermission, page.permissions));

    if (procurementPages.length > 0) {
    baseModules.push({
      key: 'procurement',
      label: 'Procurement',
      icon: ShoppingCart,
      pages: procurementPages
    });
    }
  }

  if (canAny(['view_po', 'create_grn', 'edit_grn', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment'])) {
    baseModules.push({
      key: 'tracker',
      label: 'Purchase Tracker',
      icon: ClipboardText,
      pages: [
        { path: '/purchase-tracker', label: 'Purchase Tracker', icon: ClipboardText }
      ]
    });
  }

  if (canAny(['view_vendors'])) {
    const vendorPages = [
      { path: '/vendors', label: 'Vendor Details', icon: UsersThree, permissions: ['view_vendors'] },
      { path: '/vendor-mapping', label: 'Vendor Brand Mapping', icon: GitBranch, permissions: ['view_vendors'] },
      { path: '/vendor-products', label: 'Vendor Product', icon: Package, permissions: ['view_products', 'view_vendors'] }
    ].filter(page => hasAny(hasPermission, page.permissions));

    if (vendorPages.length > 0) {
    baseModules.push({
      key: 'vendor',
      label: 'Vendor',
      icon: UsersThree,
      pages: vendorPages
    });
    }
  }

  if (canAny(['view_reports'])) {
    baseModules.push({
      key: 'reports',
      label: 'Reports',
      icon: ChartLine,
      pages: [
        { path: '/vendor-ledger', label: 'Vendor Ledger', icon: Wallet },
        { path: '/po-ledger',     label: 'PO Ledger', icon: BookOpen },
        { path: '/po-reports',    label: 'PO Reports', icon: ChartLine }
      ]
    });
  }

  if (hasPermission('manage_users') || hasPermission('manage_roles') || hasPermission('manage_permissions') || hasPermission('manage_fields')) {
    baseModules.push({
      key: 'master',
      label: 'Master Module',
      icon: Gear,
      pages: [
        { path: '/master-module', label: 'System Configuration', icon: Gear }
      ]
    });
  }

  return baseModules;
};

const findActiveModule = (pathname, modules) =>
  modules.find(m => m.pages.some(p => p.path === pathname)) || modules[0];

const isRouteAllowed = (pathname, modules) =>
  pathname === '/' || modules.some(m => m.pages.some(p => p.path === pathname));

const parseDateOnly = (value) => {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const daysUntil = (value) => {
  const due = parseDateOnly(value);
  if (!due) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
};

const formatAmount = (value) =>
  `Rs.${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const formatDueText = (days) => {
  if (days === null) return 'due date pending';
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`;
  if (days === 0) return 'due today';
  return `due in ${days} day${days === 1 ? '' : 's'}`;
};

const getPaymentSchedule = (po, accounts = {}) => {
  if (Array.isArray(accounts.paymentSchedule) && accounts.paymentSchedule.length > 0) {
    return accounts.paymentSchedule;
  }

  const terms = po.paymentTerms || {};
  const total = Number(po.totalAmount || 0);
  if (terms.paymentType === 'Payment with Slots' && Array.isArray(terms.slots)) {
    return terms.slots.map((slot, index) => ({
      label: slot.label || `Slot ${index + 1}`,
      amount: slot.amount,
      dueDate: slot.dueDate,
      paid: false
    }));
  }
  if (terms.paymentType === 'Full Payment' && terms.dueDate) {
    return [{ label: 'Full Payment', amount: total, dueDate: terms.dueDate, paid: false }];
  }
  if ((terms.paymentType === 'Credit' || terms.paymentType === 'Credit Days') && terms.dueDate) {
    return [{ label: 'Credit Payment', amount: terms.creditAmount || total, dueDate: terms.dueDate, paid: false }];
  }
  if ((terms.paymentType === 'Hybrid' || terms.paymentType === 'Custom') && (terms.dueDate || terms.balanceDueDate)) {
    return [
      terms.dueDate ? { label: 'Advance', amount: terms.advanceAmount, dueDate: terms.dueDate, paid: false } : null,
      terms.balanceDueDate ? { label: 'Balance', amount: terms.balanceAmount || total, dueDate: terms.balanceDueDate, paid: false } : null,
    ].filter(Boolean);
  }
  return [];
};

export const Layout = () => {
  const { data, login, logout, hasPermission } = useERP();
  const location = useLocation();
  const navigate = useNavigate();
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef(null);

  const modules = getModules(hasPermission);
  const hasModules = modules.length > 0;
  const fallbackPath = hasModules ? modules[0].pages[0].path : null;
  const routeAllowed = hasModules && isRouteAllowed(location.pathname, modules);
  const activeModule = hasModules ? findActiveModule(routeAllowed ? location.pathname : fallbackPath, modules) : null;
  const activePage = activeModule?.pages.find(p => p.path === (routeAllowed ? location.pathname : fallbackPath)) || activeModule?.pages[0];
  const showTabBar = (activeModule?.pages.length || 0) > 1;

  const notifications = useMemo(() => {
    const canAny = (permissions) => permissions.some(hasPermission);
    const normalize = (value) => String(value || '').toLowerCase();
    const prs = data.purchaseRequests || [];
    const pos = data.purchaseOrders || [];
    const invoices = data.invoices || [];
    const trackerEntries = data.trackerEntries || {};

    const pendingPRs = prs.filter(pr => !['complete', 'completed', 'cancelled', 'merged'].includes(normalize(pr.status))).length;
    const activePOs = pos.filter(po => !['cancelled', 'closed'].includes(normalize(po.status))).length;
    const pendingGRN = pos.filter(po => normalize(trackerEntries[po.id]?.warehouse?.status) !== 'complete').length;
    const pendingAccounts = pos.filter(po => normalize(trackerEntries[po.id]?.accounts?.status) !== 'complete').length;
    const unpaidInvoices = invoices.filter(inv => !['paid', 'complete', 'completed'].includes(normalize(inv.status))).length;
    const completedPOs = pos.filter(po => (
      normalize(trackerEntries[po.id]?.warehouse?.status) === 'complete'
      && normalize(trackerEntries[po.id]?.accounts?.status) === 'complete'
    )).length;
    const accountDueAlerts = pos.flatMap(po => {
      if (normalize(po.status) === 'cancelled') return [];
      const accounts = trackerEntries[po.id]?.accounts || {};
      return getPaymentSchedule(po, accounts)
        .map((slot, index) => {
          const days = daysUntil(slot.dueDate);
          if (slot.paid || days === null || days > 3) return null;
          const amount = Number(slot.amount || 0) || Number(po.totalAmount || 0);
          return {
            po,
            slot,
            index,
            days,
            amount
          };
        })
        .filter(Boolean);
    }).sort((a, b) => a.days - b.days);

    const items = [];

    if (canAny(['view_pr', 'create_pr', 'edit_pr', 'approve_pr']) && pendingPRs > 0) {
      items.push({
        id: 'pending-pr',
        title: 'Purchase requests need attention',
        detail: `${pendingPRs} PR item${pendingPRs === 1 ? '' : 's'} pending review or action`,
        count: pendingPRs,
        route: '/purchase-request',
        tone: 'blue',
        Icon: FileText
      });
    }

    if (canAny(['view_purchase_orders', 'create_po', 'edit_po', 'send_po']) && activePOs > 0) {
      items.push({
        id: 'active-po',
        title: 'Purchase orders are moving',
        detail: `${activePOs} PO${activePOs === 1 ? '' : 's'} currently active in procurement`,
        count: activePOs,
        route: '/purchase-orders',
        tone: 'orange',
        Icon: ShoppingCart
      });
    }

    if (canAny(['view_po', 'create_grn', 'edit_grn']) && pendingGRN > 0) {
      items.push({
        id: 'pending-grn',
        title: 'Warehouse inward pending',
        detail: `${pendingGRN} PO${pendingGRN === 1 ? '' : 's'} waiting for GRN completion`,
        count: pendingGRN,
        route: '/purchase-tracker',
        tone: 'green',
        Icon: Truck
      });
    }

    if (canAny(['view_po', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment']) && (pendingAccounts > 0 || unpaidInvoices > 0)) {
      const count = Math.max(pendingAccounts, unpaidInvoices);
      items.push({
        id: 'pending-accounts',
        title: 'Accounts follow-up required',
        detail: `${count} payment/invoice workflow${count === 1 ? '' : 's'} not completed`,
        count,
        route: '/purchase-tracker',
        tone: 'violet',
        Icon: Receipt
      });
    }

    if (canAny(['view_po', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment']) && accountDueAlerts.length > 0) {
      accountDueAlerts.slice(0, 5).forEach(alert => {
        const poNumber = alert.po.poNumber || alert.po.id || 'PO';
        const label = alert.slot.label || `Slot ${alert.index + 1}`;
        items.push({
          id: `due-payment-${alert.po.id}-${alert.index}`,
          title: alert.days < 0 ? 'Payment overdue for PO' : 'PO payment due soon',
          detail: `${poNumber} - ${label} ${formatDueText(alert.days)} - ${formatAmount(alert.amount)}`,
          count: 1,
          route: '/purchase-tracker?section=accounts&status=All',
          tone: alert.days < 0 ? 'red' : 'amber',
          Icon: Wallet
        });
      });
    }

    if (hasPermission('view_reports') && completedPOs > 0) {
      items.push({
        id: 'reports-ready',
        title: 'Reports have fresh completed PO data',
        detail: `${completedPOs} completed PO${completedPOs === 1 ? '' : 's'} available for reports`,
        count: completedPOs,
        route: '/po-reports',
        tone: 'cyan',
        Icon: ChartLine
      });
    }

    return items;
  }, [data.purchaseRequests, data.purchaseOrders, data.invoices, data.trackerEntries, hasPermission]);

  const alertCount = notifications.reduce((total, item) => total + item.count, 0);
  const alertSummary = notifications.length > 0
    ? `${alertCount} active alert${alertCount === 1 ? '' : 's'}`
    : 'All clear';

  useEffect(() => {
    if (!alertsOpen) return undefined;
    const handlePointerDown = (event) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [alertsOpen]);

  const openNotification = (route) => {
    setAlertsOpen(false);
    navigate(route);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    const user = login(loginForm.username, loginForm.password);
    if (user) {
      setLoginError('');
      setLoginForm({ username: '', password: '' });
    } else {
      setLoginError('Invalid username or password');
    }
  };

  const handleLogout = () => {
    logout();
  };

  // Show login form if not authenticated
  if (!data.currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">ProcureSync Login</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  required
                />
              </div>
              {loginError && (
                <p className="text-red-500 text-sm">{loginError}</p>
              )}
              <Button type="submit" className="w-full">Login</Button>
            </form>
            <div className="mt-4 text-sm text-gray-600">
              <p>Demo accounts:</p>
              <p>admin / admin123 (Admin)</p>
              <p>purchase / purchase123 (Purchase Manager)</p>
              <p>warehouse / warehouse123 (Warehouse Manager)</p>
              <p>accounts / accounts123 (Accounts Manager)</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!hasModules) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--erp-page)' }}>
        <Card className="w-full max-w-lg">
          <CardHeader>
            <div className="w-12 h-12 rounded-lg flex items-center justify-center mb-3" style={{ background: 'var(--erp-error-soft)', color: 'var(--erp-error)' }}>
              <WarningCircle size={26} weight="fill" />
            </div>
            <CardTitle>No module access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--erp-muted)' }}>
              Your role does not currently have view permission for any module. Ask an administrator to enable module access from Master Module.
            </p>
            <div className="flex items-center justify-between rounded-lg px-3 py-2" style={{ background: '#F8FAFC', border: '1px solid var(--erp-border)' }}>
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--erp-text)' }}>{data.currentUser.name}</p>
                <p className="text-xs" style={{ color: '#7C8FA3' }}>{data.currentUser.roleData?.name || data.currentUser.role}</p>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>Logout</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!routeAllowed) {
    return <Navigate to={fallbackPath} replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--erp-page)' }}>

      {/* ── Sidebar — modules only ─────────────────────────── */}
      <aside
        className="flex flex-col flex-shrink-0 overflow-y-auto"
        style={{
          width: '232px',
          background: 'linear-gradient(180deg, #0B1F33 0%, #102A43 100%)',
          borderRight: '1px solid rgba(255,255,255,0.08)'
        }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 mb-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #2F70B2, #16A37A)', boxShadow: '0 10px 24px rgba(22, 163, 122, 0.22)' }}
          >
            <Cube size={19} weight="fill" className="text-white" />
          </div>
          <div>
            <span className="text-white font-bold text-[15px] tracking-tight block" style={{ fontFamily: 'Chivo, sans-serif' }}>
              ProcureSync
            </span>
            <span className="text-xs" style={{ color: '#8EA3B8' }}>ERP Purchase Suite</span>
          </div>
        </div>

        {/* Modules */}
        <nav className="flex-1 px-3 py-4">
          <p className="text-xs font-semibold uppercase tracking-widest px-3 mb-3" style={{ color: '#7890A8', letterSpacing: '0.12em' }}>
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
        <div className="px-3 py-4" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <img
              src="https://images.unsplash.com/photo-1544723495-432537d12f6c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzN8MHwxfHNlYXJjaHwxfHxjb3Jwb3JhdGUlMjBhdmF0YXJ8ZW58MHx8fHwxNzc1NzM0OTAyfDA&ixlib=rb-4.1.0&q=85"
              alt="User"
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              style={{ border: '1.5px solid rgba(255,255,255,0.15)' }}
            />
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">{data.currentUser.name}</p>
              <p className="text-xs truncate" style={{ color: '#8EA3B8' }}>{data.currentUser.roleData?.name || data.currentUser.role}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="w-full mt-2 text-xs"
            style={{ color: '#8EA3B8' }}
          >
            Logout
          </Button>
        </div>
      </aside>

      {/* ── Right panel ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Header */}
        <header
          className="flex items-center justify-between flex-shrink-0 px-8"
          style={{
            height: '62px',
            background: '#FFFFFF',
            borderBottom: '1px solid var(--erp-border)',
            boxShadow: '0 1px 0 rgba(19,35,58,0.04)'
          }}
        >
          <div className="flex items-center gap-2 text-sm">
            <span style={{ color: '#7C8FA3', fontWeight: 600 }}>ProcureSync</span>
            <CaretRight size={13} style={{ color: '#B7C6D6' }} />
            <span style={{ color: '#52677D', fontWeight: 600 }}>{activeModule.label}</span>
            {showTabBar && (
              <>
                <CaretRight size={13} style={{ color: '#B7C6D6' }} />
                <span style={{ color: 'var(--erp-text)', fontWeight: 800 }}>{activePage.label}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                aria-label="Open alerts and notifications"
                aria-expanded={alertsOpen}
                onClick={() => setAlertsOpen(open => !open)}
                className={`notification-trigger ${alertsOpen ? 'is-open' : ''}`}
              >
                <Bell size={18} weight={alertsOpen ? 'fill' : 'regular'} />
                {alertCount > 0 && (
                  <>
                    <span className="notification-pulse" />
                    <span className="notification-count">{alertCount > 99 ? '99+' : alertCount}</span>
                  </>
                )}
              </button>

              {alertsOpen && (
                <div className="notification-panel">
                  <div className="notification-panel-header">
                    <div>
                      <p className="notification-eyebrow">Alerts</p>
                      <h3>Notifications</h3>
                    </div>
                    <span className={notifications.length > 0 ? 'notification-live' : 'notification-clear'}>
                      {alertSummary}
                    </span>
                  </div>

                  <div className="notification-panel-body">
                    {notifications.length > 0 ? (
                      notifications.map(item => {
                        const Icon = item.Icon;
                        return (
                          <button
                            type="button"
                            key={item.id}
                            className={`notification-item tone-${item.tone}`}
                            onClick={() => openNotification(item.route)}
                          >
                            <span className="notification-item-icon">
                              <Icon size={18} weight="fill" />
                            </span>
                            <span className="notification-item-copy">
                              <strong>{item.title}</strong>
                              <small>{item.detail}</small>
                            </span>
                            <span className="notification-item-meta">
                              <span>{item.count}</span>
                              <ArrowRight size={14} weight="bold" />
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <div className="notification-empty">
                        <span>
                          <CheckCircle size={26} weight="fill" />
                        </span>
                        <strong>No pending alerts</strong>
                        <small>Your current role has no urgent procurement updates.</small>
                      </div>
                    )}
                  </div>

                  <div className="notification-panel-footer">
                    <span><Clock size={13} weight="bold" /> Live from dashboard data</span>
                    {notifications.length > 0 && (
                      <span><WarningCircle size={13} weight="bold" /> Role based</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pl-3" style={{ borderLeft: '1px solid var(--erp-border)' }}>
              <img
                src="https://images.unsplash.com/photo-1544723495-432537d12f6c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzN8MHwxfHNlYXJjaHwxfHxjb3Jwb3JhdGUlMjBhdmF0YXJ8ZW58MHx8fHwxNzc1NzM0OTAyfDA&ixlib=rb-4.1.0&q=85"
                alt="User"
                className="w-8 h-8 rounded-full object-cover"
                style={{ border: '2px solid var(--erp-border)' }}
              />
              <div className="hidden sm:block">
                <p className="text-xs font-semibold" style={{ color: 'var(--erp-text)' }}>{data.currentUser.name}</p>
                <p className="text-xs" style={{ color: '#7C8FA3' }}>{data.currentUser.roleData?.name || data.currentUser.role}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Top tab bar — sub-pages of active module */}
        {showTabBar && (
          <div
            className="flex items-center gap-2 px-5 flex-shrink-0 overflow-x-auto"
            style={{
              background: '#F8FAFC',
              borderBottom: '1px solid var(--erp-border)',
              height: '44px'
            }}
            data-testid="module-tabbar"
          >
            {activeModule.pages.map(p => {
              const isActive = p.path === location.pathname;
              const Icon = p.icon || FileText;
              return (
                <Link
                  key={p.path}
                  to={p.path}
                  data-testid={`tab-${p.label.toLowerCase().replace(/\s+/g, '-')}`}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    color: isActive ? '#FFFFFF' : '#334155',
                    background: isActive ? 'var(--erp-primary)' : '#EEF3F8',
                    borderRadius: '4px',
                    border: isActive ? '1px solid var(--erp-primary-strong)' : '1px solid #DDE6EF',
                    boxShadow: isActive ? '0 6px 14px rgba(31,95,153,0.18)' : 'none'
                  }}
                >
                  <Icon size={14} weight={isActive ? 'fill' : 'bold'} />
                  {p.label}
                </Link>
              );
            })}
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 overflow-auto" style={{ background: 'var(--erp-page)' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};
