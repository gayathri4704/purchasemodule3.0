import React, { useMemo } from 'react';
import { useERP } from '../context/ERPContext';
import { useNavigate } from 'react-router-dom';
import {
  FileText, CheckCircle,
  TrendUp, Package, ArrowUpRight, Truck, Wallet, UsersThree,
  ClipboardText, Hourglass, GitMerge, XCircle
} from '@phosphor-icons/react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line
} from 'recharts';
import { toast } from 'sonner';

function computeAccountsStatus(schedule) {
  if (!schedule || schedule.length === 0) return 'Pending';
  if (schedule.every(s => s.paid)) return 'Complete';
  if (schedule.some(s => s.paid)) return 'Partial';
  return 'Pending';
}

function normalizeStatus(s) {
  if (!s) return 'Pending';
  if (s === 'Completed' || s === 'Acknowledged') return 'Complete';
  return s;
}

const StatCard = ({ title, value, icon: Icon, gradient, trend, trendLabel, sub }) => (
  <div
    className="stat-card bg-white rounded-xl p-5 border flex flex-col gap-4"
    style={{ borderColor: 'var(--erp-border)', boxShadow: '0 8px 22px rgba(19,35,58,0.055)' }}
    data-testid={`stat-${title.toLowerCase().replace(/\s+/g, '-')}`}
  >
    <div className="flex items-start justify-between">
      <div
        className="w-11 h-11 rounded-lg flex items-center justify-center"
        style={{ background: gradient, boxShadow: '0 10px 18px rgba(19,35,58,0.12)' }}
      >
        <Icon size={22} weight="fill" className="text-white" />
      </div>
      {trend !== undefined && (
        <span
          className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full"
          style={{ background: trend >= 0 ? 'var(--erp-success-soft)' : 'var(--erp-error-soft)', color: trend >= 0 ? 'var(--erp-success)' : 'var(--erp-error)' }}
        >
          <ArrowUpRight size={12} style={{ transform: trend < 0 ? 'rotate(90deg)' : '' }} />
          {Math.abs(trend)}%
        </span>
      )}
    </div>
    <div>
      <p className="text-3xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
        {value}
      </p>
      <p className="text-sm font-semibold mt-0.5" style={{ color: '#52677D' }}>{title}</p>
      {sub && <p className="text-xs mt-1" style={{ color: '#7C8FA3' }}>{sub}</p>}
    </div>
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white rounded-lg px-4 py-3 border text-sm" style={{ borderColor: 'var(--erp-border)', boxShadow: '0 12px 28px rgba(19,35,58,0.14)' }}>
        <p className="font-semibold text-slate-800 mb-1">{label}</p>
        {payload.map(item => (
          <p key={item.dataKey} className="font-bold flex items-center justify-between gap-5" style={{ color: item.color || 'var(--erp-primary)' }}>
            <span>{item.name}</span>
            <span>Rs.{Number(item.value || 0).toLocaleString('en-IN')}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

const formatINR = (value) => `Rs.${Number(value || 0).toLocaleString('en-IN')}`;

const formatINRCompact = (value) => {
  const amount = Number(value || 0);
  if (amount >= 10000000) return `Rs.${(amount / 10000000).toFixed(1)}Cr`;
  if (amount >= 100000) return `Rs.${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `Rs.${(amount / 1000).toFixed(0)}k`;
  return `Rs.${amount}`;
};

const getRecordDate = (record) => record?.poDate || record?.prDate || record?.createdAt || record?.date;
const getRecordAmount = (record) => Number(record?.totalAmount || record?.amount || record?.subtotal || 0);

const buildMonthlyProcurementData = (purchaseRequests = [], purchaseOrders = []) => {
  const now = new Date();
  const months = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (6 - index), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      month: date.toLocaleDateString('en-US', { month: 'short' }),
      prValue: 0,
      poValue: 0,
      prs: 0,
      pos: 0,
      total: 0,
    };
  });

  const byMonth = months.reduce((acc, month) => ({ ...acc, [month.key]: month }), {});

  purchaseRequests.forEach(pr => {
    const date = new Date(getRecordDate(pr));
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) return;
    byMonth[key].prValue += getRecordAmount(pr);
    byMonth[key].prs += 1;
  });

  purchaseOrders.forEach(po => {
    const date = new Date(getRecordDate(po));
    if (Number.isNaN(date.getTime())) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) return;
    byMonth[key].poValue += getRecordAmount(po);
    byMonth[key].pos += 1;
  });

  return months.map(month => ({
    ...month,
    total: month.prValue + month.poValue,
  }));
};

const CHART_PALETTE = ['#BFD9D8', '#F7AFC6', '#BFD6A4', '#FFE9A7', '#AFC7EE', '#C8B7DE'];

const buildStatusPieData = (counts = {}) => (
  [
    { name: 'PR Pending', value: counts.prPending || 0, color: '#FFE9A7' },
    { name: 'PR Complete', value: counts.prComplete || 0, color: '#BFD6A4' },
    { name: 'PO Active', value: counts.poActive || 0, color: '#AFC7EE' },
    { name: 'PO Complete', value: counts.poComplete || 0, color: '#C8B7DE' },
  ].filter(item => item.value > 0)
);

const buildVendorValueData = (purchaseOrders = [], vendors = []) => {
  const vendorNames = vendors.reduce((acc, vendor) => ({ ...acc, [vendor.id]: vendor.name }), {});
  const totals = {};

  purchaseOrders.forEach(po => {
    const label = po.vendorName || vendorNames[po.vendorId] || 'Unknown Vendor';
    totals[label] = (totals[label] || 0) + getRecordAmount(po);
  });

  return Object.entries(totals)
    .map(([vendor, value]) => ({ vendor, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
};

const percentLabel = ({ percent }) => `${Math.round(percent * 100)}%`;

const PO_STATUS_COLORS = {
  Draft:              { bg: '#EEF3F8', text: '#52677D' },
  Generated:          { bg: '#EAF3FB', text: '#1F5F99' },
  Sent:               { bg: '#EAF3FB', text: '#1F5F99' },
  'Partially Received': { bg: '#FFF4D6', text: '#C27803' },
  Completed:          { bg: '#E8F6F0', text: '#16815F' },
  Cancelled:          { bg: '#FDECEC', text: '#B42318' },
};

const PR_STATUS_MAP = {
  Draft: ['Draft'],
  Pending: ['Pending', 'Open', 'Partially PO Generated'],
  Complete: ['Complete', 'Completed'],
  Merged: ['Merged'],
  Canceled: ['Canceled', 'Cancelled'],
};

const PR_STATUS_TILES = [
  { key: 'All', label: 'All', icon: ClipboardText, color: '#1F5F99', bg: '#EAF3FB', border: '#BFD4EA' },
  { key: 'Draft', label: 'Draft', icon: FileText, color: '#B7791F', bg: '#FFF7E6', border: '#F6D89A' },
  { key: 'Pending', label: 'Pending', icon: Hourglass, color: '#6D55B8', bg: '#F2EEFF', border: '#D8CCFF' },
  { key: 'Complete', label: 'Complete', icon: CheckCircle, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
  { key: 'Merged', label: 'Merged', icon: GitMerge, color: '#7C3AED', bg: '#F5F0FF', border: '#D7C4FE' },
  { key: 'Canceled', label: 'Canceled', icon: XCircle, color: '#B42318', bg: '#FDECEC', border: '#F5B7B1' },
];

const countPRStatus = (purchaseRequests, key) => {
  if (key === 'All') return purchaseRequests.length;
  const statuses = new Set(PR_STATUS_MAP[key] || [key]);
  return purchaseRequests.filter(pr => statuses.has(pr.status)).length;
};

const PO_STATUS_TILES = [
  { key: 'All', label: 'All', icon: ClipboardText, color: '#164A78', bg: '#EAF3FB', border: '#BFD4EA' },
  { key: 'Draft', label: 'Draft', icon: FileText, color: '#52677D', bg: '#EEF3F8', border: '#CDD9E5' },
  { key: 'Generated', label: 'Generated', icon: Package, color: '#1F5F99', bg: '#EAF3FB', border: '#BFD4EA' },
  { key: 'Sent', label: 'Sent', icon: Truck, color: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' },
  { key: 'Partially Received', label: 'Partial', icon: Hourglass, color: '#C27803', bg: '#FFF4D6', border: '#F3D38B' },
  { key: 'Completed', label: 'Completed', icon: CheckCircle, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
];

const countPOStatus = (purchaseOrders, key) =>
  key === 'All' ? purchaseOrders.length : purchaseOrders.filter(po => po.status === key).length;

const TRACKER_STATUS_TILES = {
  purchase: [
    { key: 'All', label: 'All', icon: ClipboardText, color: '#1F5F99', bg: '#EAF3FB', border: '#BFD4EA' },
    { key: 'Pending', label: 'Pending', icon: Hourglass, color: '#B7791F', bg: '#FFF7E6', border: '#F6D89A' },
    { key: 'Partial', label: 'Partial', icon: Package, color: '#C27803', bg: '#FFF4D6', border: '#F3D38B' },
    { key: 'Complete', label: 'Complete', icon: CheckCircle, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
  ],
  warehouse: [
    { key: 'All', label: 'All', icon: Truck, color: '#047857', bg: '#ECFDF5', border: '#A7F3D0' },
    { key: 'Pending', label: 'Pending', icon: Hourglass, color: '#B7791F', bg: '#FFF7E6', border: '#F6D89A' },
    { key: 'Partial', label: 'Partial', icon: Package, color: '#C27803', bg: '#FFF4D6', border: '#F3D38B' },
    { key: 'Complete', label: 'Complete', icon: CheckCircle, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
  ],
  accounts: [
    { key: 'All', label: 'All', icon: Wallet, color: '#6D28D9', bg: '#F5F0FF', border: '#D7C4FE' },
    { key: 'Pending', label: 'Pending', icon: Hourglass, color: '#B7791F', bg: '#FFF7E6', border: '#F6D89A' },
    { key: 'Partial', label: 'Partial', icon: Package, color: '#7C3AED', bg: '#F5F0FF', border: '#D7C4FE' },
    { key: 'Complete', label: 'Complete', icon: CheckCircle, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
  ],
};

const buildTrackerCounts = (purchaseOrders = [], trackerEntries = {}, section) => {
  const counts = { All: 0, Pending: 0, Partial: 0, Complete: 0 };
  const trackedPOs = purchaseOrders.filter(po => ['Generated', 'Sent', 'Partially Received', 'Completed'].includes(po.status));

  trackedPOs.forEach(po => {
    const entry = trackerEntries?.[po.id] || {};
    const vendorStatus = normalizeStatus(entry.vendor?.status);
    const warehouseStatus = normalizeStatus(entry.warehouse?.status);
    const accountsStatus = computeAccountsStatus(entry.accounts?.paymentSchedule);
    const status = section === 'warehouse'
      ? warehouseStatus
      : section === 'accounts'
        ? accountsStatus
        : [vendorStatus, warehouseStatus, accountsStatus].every(s => s === 'Complete')
          ? 'Complete'
          : [vendorStatus, warehouseStatus, accountsStatus].some(s => s !== 'Pending')
            ? 'Partial'
            : 'Pending';

    counts.All += 1;
    counts[status] = (counts[status] || 0) + 1;
  });

  return counts;
};

const REPORT_TILES = [
  { key: 'vendor-ledger', label: 'Vendor Ledger', shortLabel: 'Vendors', icon: UsersThree, color: '#1F5F99', bg: '#EAF3FB', border: '#BFD4EA' },
  { key: 'po-ledger', label: 'PO Ledger', shortLabel: 'PO Ledger', icon: Wallet, color: '#16815F', bg: '#E8F6F0', border: '#B9E3D3' },
  { key: 'po-reports', label: 'PO Reports', shortLabel: 'Reports', icon: TrendUp, color: '#7C3AED', bg: '#F5F0FF', border: '#D7C4FE' },
  { key: 'pending', label: 'Invoice Pending', shortLabel: 'Pending', icon: Hourglass, color: '#C27803', bg: '#FFF4D6', border: '#F3D38B' },
];

const PRStatusCard = ({ counts, onSelect }) => {
  const total = counts.All || 0;
  const activeCount = (counts.Pending || 0) + (counts.Draft || 0);

  return (
    <div
      className="pr-status-card bg-white rounded-xl p-5 border lg:col-span-2"
      style={{ borderColor: '#DDE6EF', boxShadow: '0 14px 34px rgba(19,35,58,0.075)' }}
      data-testid="pr-status-card"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'linear-gradient(135deg, #1F5F99, #5B6CF6)', boxShadow: '0 12px 24px rgba(31,95,153,0.22)' }}
          >
            <ClipboardText size={24} weight="fill" className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
              {total}
            </p>
            <p className="text-sm font-bold" style={{ color: '#26384D' }}>Purchase Requests</p>
            <p className="text-xs mt-0.5" style={{ color: '#7C8FA3' }}>{activeCount} waiting for action</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect('All')}
          className="text-xs font-bold px-3 py-1.5 rounded-full transition-all hover:-translate-y-0.5"
          style={{ background: '#EAF3FB', color: '#1F5F99', border: '1px solid #BFD4EA' }}
        >
          View PRs
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {PR_STATUS_TILES.map(tile => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => onSelect(tile.key)}
              className="pr-status-chip"
              style={{ '--pr-color': tile.color, '--pr-bg': tile.bg, '--pr-border': tile.border }}
              data-testid={`pr-status-${tile.key.toLowerCase()}`}
            >
              <span className="pr-status-chip-icon">
                <Icon size={15} weight="fill" />
              </span>
              <span className="pr-status-chip-label">{tile.label}</span>
              <span className="pr-status-chip-count">{counts[tile.key] || 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const POStatusCard = ({ counts, onSelect }) => {
  const total = counts.All || 0;
  const openCount = (counts.Draft || 0) + (counts.Generated || 0) + (counts.Sent || 0) + (counts['Partially Received'] || 0);

  return (
    <div
      className="pr-status-card po-status-card bg-white rounded-xl p-5 border lg:col-span-2"
      style={{ borderColor: '#DDE6EF', boxShadow: '0 14px 34px rgba(19,35,58,0.075)' }}
      data-testid="po-status-card"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'linear-gradient(135deg, #F97316, #DC2626)', boxShadow: '0 12px 24px rgba(249,115,22,0.2)' }}
          >
            <Package size={24} weight="fill" className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
              {total}
            </p>
            <p className="text-sm font-bold" style={{ color: '#26384D' }}>Purchase Orders</p>
            <p className="text-xs mt-0.5" style={{ color: '#7C8FA3' }}>{openCount} active order(s)</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect('All')}
          className="text-xs font-bold px-3 py-1.5 rounded-full transition-all hover:-translate-y-0.5"
          style={{ background: '#FFF4D6', color: '#C27803', border: '1px solid #F3D38B' }}
        >
          View POs
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {PO_STATUS_TILES.map(tile => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => onSelect(tile.key)}
              className="pr-status-chip"
              style={{ '--pr-color': tile.color, '--pr-bg': tile.bg, '--pr-border': tile.border }}
              data-testid={`po-status-${tile.key.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <span className="pr-status-chip-icon">
                <Icon size={15} weight="fill" />
              </span>
              <span className="pr-status-chip-label">{tile.label}</span>
              <span className="pr-status-chip-count">{counts[tile.key] || 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const TrackerStatusCard = ({ title, subtitle, section, icon: Icon, counts, gradient, onSelect }) => (
  <div
    className={`pr-status-card tracker-status-card ${section}-tracker-card bg-white rounded-xl p-5 border`}
    style={{ borderColor: '#DDE6EF', boxShadow: '0 14px 34px rgba(19,35,58,0.075)' }}
    data-testid={`${section}-status-card`}
  >
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: gradient, boxShadow: '0 12px 24px rgba(19,35,58,0.16)' }}
        >
          <Icon size={22} weight="fill" className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
            {counts.All || 0}
          </p>
          <p className="text-sm font-bold" style={{ color: '#26384D' }}>{title}</p>
          <p className="text-xs mt-0.5" style={{ color: '#7C8FA3' }}>{subtitle}</p>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3">
      {TRACKER_STATUS_TILES[section].map(tile => {
        const TileIcon = tile.icon;
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onSelect(section, tile.key)}
            className="pr-status-chip tracker-status-chip"
            style={{ '--pr-color': tile.color, '--pr-bg': tile.bg, '--pr-border': tile.border }}
            data-testid={`${section}-status-${tile.key.toLowerCase()}`}
          >
            <span className="pr-status-chip-icon">
              <TileIcon size={15} weight="fill" />
            </span>
            <span className="pr-status-chip-label">{tile.label}</span>
            <span className="pr-status-chip-count">{counts[tile.key] || 0}</span>
          </button>
        );
      })}
    </div>
  </div>
);

const ReportsStatusCard = ({ counts, onSelect }) => (
  <div
    className="pr-status-card reports-status-card bg-white rounded-xl p-5 border"
    style={{ borderColor: '#DDE6EF', boxShadow: '0 14px 34px rgba(19,35,58,0.075)' }}
    data-testid="reports-status-card"
  >
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg, #0EA5E9, #7C3AED)', boxShadow: '0 12px 24px rgba(14,165,233,0.18)' }}
        >
          <TrendUp size={22} weight="fill" className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
            {counts['po-reports'] || 0}
          </p>
          <p className="text-sm font-bold" style={{ color: '#26384D' }}>Reports</p>
          <p className="text-xs mt-0.5" style={{ color: '#7C8FA3' }}>{counts.pending || 0} invoice pending</p>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3">
      {REPORT_TILES.map(tile => {
        const Icon = tile.icon;
        return (
          <button
            key={tile.key}
            type="button"
            onClick={() => onSelect(tile.key)}
            className="pr-status-chip tracker-status-chip"
            style={{ '--pr-color': tile.color, '--pr-bg': tile.bg, '--pr-border': tile.border }}
            data-testid={`report-link-${tile.key}`}
          >
            <span className="pr-status-chip-icon">
              <Icon size={15} weight="fill" />
            </span>
            <span className="pr-status-chip-label">{tile.shortLabel}</span>
            <span className="pr-status-chip-count">{counts[tile.key] || 0}</span>
          </button>
        );
      })}
    </div>
  </div>
);

const TRACKING_STAGES = [
  { key: 'po', label: 'PO Sent', icon: FileText },
  { key: 'inward', label: 'Inward', icon: Truck },
  { key: 'payment', label: 'Payment', icon: Wallet },
];

function getTrackingMeta(po, grns, invoices, trackerEntry = {}) {
  const warehouseStatus = normalizeStatus(trackerEntry.warehouse?.status);
  const accountsStatus = computeAccountsStatus(trackerEntry.accounts?.paymentSchedule);
  const invoiceStatus = invoices.length > 0 ? invoices[0].status : accountsStatus;
  const hasPoMovement = !['Draft', 'Generated', 'Cancelled'].includes(po.status);
  const hasGrn = grns.length > 0 || warehouseStatus === 'Complete' || po.status === 'Partially Received' || po.status === 'Completed';
  const hasInvoice = invoices.length > 0 || accountsStatus === 'Partial' || accountsStatus === 'Complete';
  const isPaid = invoiceStatus === 'Paid' || accountsStatus === 'Complete';
  const isComplete = po.status === 'Completed' || (hasPoMovement && hasGrn && isPaid);
  const completedSteps = [hasPoMovement || isComplete, hasGrn || isComplete, hasInvoice || isPaid || isComplete];
  const completedCount = completedSteps.filter(Boolean).length;

  let currentLabel = 'PO preparation';
  let tone = { bg: '#EEF3F8', text: '#52677D', line: '#94A3B8' };

  if (po.status === 'Cancelled') {
    currentLabel = 'Cancelled';
    tone = { bg: '#FDECEC', text: '#B42318', line: '#EF4444' };
  } else if (isComplete) {
    currentLabel = 'Completed';
    tone = { bg: '#E8F6F0', text: '#16815F', line: '#10B981' };
  } else if (isPaid) {
    currentLabel = 'Payment complete';
    tone = { bg: '#E8F6F0', text: '#16815F', line: '#10B981' };
  } else if (hasInvoice) {
    currentLabel = accountsStatus === 'Partial' ? 'Payment partial' : 'Invoice review';
    tone = { bg: '#FEF2F2', text: '#B42318', line: '#EF4444' };
  } else if (hasGrn) {
    currentLabel = 'Inward complete';
    tone = { bg: '#FFF4D6', text: '#B7791F', line: '#F59E0B' };
  } else if (hasPoMovement) {
    currentLabel = 'Awaiting inward';
    tone = { bg: '#EAF3FB', text: '#1F5F99', line: '#2563EB' };
  }

  return {
    invoiceStatus,
    paymentStatus: accountsStatus,
    grnStatus: hasGrn ? 'Inward complete' : 'Pending',
    completedSteps,
    progress: Math.round((completedCount / TRACKING_STAGES.length) * 100),
    currentLabel,
    tone,
  };
}

export const Dashboard = () => {
  const { data, hasPermission } = useERP();
  const navigate = useNavigate();
  const canAny = (permissions) => permissions.some(hasPermission);

  const prCounts = useMemo(
    () => {
      const purchaseRequests = data.purchaseRequests || [];
      return PR_STATUS_TILES.reduce((acc, tile) => ({ ...acc, [tile.key]: countPRStatus(purchaseRequests, tile.key) }), {});
    },
    [data.purchaseRequests]
  );
  const poCounts = useMemo(
    () => {
      const purchaseOrders = data.purchaseOrders || [];
      return PO_STATUS_TILES.reduce((acc, tile) => ({ ...acc, [tile.key]: countPOStatus(purchaseOrders, tile.key) }), {});
    },
    [data.purchaseOrders]
  );
  const purchaseTrackingCounts = useMemo(
    () => buildTrackerCounts(data.purchaseOrders || [], data.trackerEntries || {}, 'purchase'),
    [data.purchaseOrders, data.trackerEntries]
  );
  const reportsCounts = useMemo(
    () => {
      const purchaseOrders = data.purchaseOrders || [];
      const pendingInvoices = purchaseOrders.filter(po => {
        const accounts = data.trackerEntries?.[po.id]?.accounts || {};
        return po.status !== 'Cancelled' && computeAccountsStatus(accounts.paymentSchedule) !== 'Complete';
      }).length;

      return {
        'vendor-ledger': (data.vendors || []).length,
        'po-ledger': purchaseOrders.length,
        'po-reports': purchaseOrders.length,
        pending: pendingInvoices,
      };
    },
    [data.purchaseOrders, data.trackerEntries, data.vendors]
  );

  const openPurchaseRequests = (status) => {
    if (!canAny(['view_pr', 'create_pr', 'edit_pr', 'approve_pr'])) {
      toast.error('You do not have access to Purchase Request');
      return;
    }
    navigate(`/purchase-request?status=${encodeURIComponent(status)}`);
  };

  const openPurchaseOrders = (status) => {
    if (!canAny(['view_purchase_orders', 'create_po', 'edit_po', 'send_po'])) {
      toast.error('You do not have access to Purchase Order');
      return;
    }
    navigate(`/purchase-orders?status=${encodeURIComponent(status)}`);
  };

  const openPurchaseTracker = (section, status) => {
    if (!canAny(['view_po', 'create_grn', 'edit_grn', 'create_invoice', 'edit_invoice', 'create_payment', 'edit_payment'])) {
      toast.error('You do not have access to Purchase Tracker');
      return;
    }
    navigate(`/purchase-tracker?section=${encodeURIComponent(section)}&status=${encodeURIComponent(status)}`);
  };

  const openReports = (reportKey) => {
    if (!hasPermission('view_reports')) {
      toast.error('You do not have access to Reports');
      return;
    }
    if (reportKey === 'vendor-ledger') navigate('/vendor-ledger');
    else if (reportKey === 'po-ledger') navigate('/po-ledger');
    else if (reportKey === 'pending') navigate('/po-reports?tab=pending');
    else navigate('/po-reports?tab=all');
  };

  // Live status breakdown — recomputed on every render (auto-updates as context changes)
  const liveBreakdown = useMemo(() => {
    const trackedPOs = data.purchaseOrders.filter(po => po.poNumber);
    const breakdown = { Pending: 0, 'In Progress': 0, Completed: 0 };
    const vendor = { Pending: 0, 'In Progress': 0, Complete: 0 };
    const warehouse = { Pending: 0, 'In Progress': 0, Complete: 0 };
    const payment = { Pending: 0, Partial: 0, Complete: 0 };

    trackedPOs.forEach(po => {
      const entry = data.trackerEntries?.[po.id] || {};
      const vS = normalizeStatus(entry.vendor?.status);
      const wS = normalizeStatus(entry.warehouse?.status);
      const aS = computeAccountsStatus(entry.accounts?.paymentSchedule);
      const trackerComplete = [vS, wS, aS].every(s => s === 'Complete');

      // PO-level status bucket, including tracker-complete POs whose base PO status is still Sent.
      if (po.status === 'Completed' || trackerComplete) breakdown.Completed++;
      else if (po.status === 'Draft' || po.status === 'Generated') breakdown.Pending++;
      else breakdown['In Progress']++;

      if (vS === 'Complete') vendor.Complete++;
      else if (vS === 'Pending') vendor.Pending++;
      else vendor['In Progress']++;

      if (wS === 'Complete') warehouse.Complete++;
      else if (wS === 'Pending') warehouse.Pending++;
      else warehouse['In Progress']++;

      payment[aS] = (payment[aS] || 0) + 1;
    });

    return { total: trackedPOs.length, breakdown, vendor, warehouse, payment };
  }, [data.purchaseOrders, data.trackerEntries]);

  const monthlyData = useMemo(
    () => buildMonthlyProcurementData(data.purchaseRequests || [], data.purchaseOrders || []),
    [data.purchaseRequests, data.purchaseOrders]
  );
  const currentMonth = monthlyData[monthlyData.length - 1] || { total: 0, prs: 0, pos: 0 };
  const previousMonth = monthlyData[monthlyData.length - 2] || { total: 0 };
  const monthlyTrend = previousMonth.total === 0
    ? (currentMonth.total > 0 ? 100 : 0)
    : Math.round(((currentMonth.total - previousMonth.total) / previousMonth.total) * 100);
  const chartTotal = monthlyData.reduce((sum, month) => sum + month.total, 0);
  const statusChartData = useMemo(
    () => buildStatusPieData({
      prPending: (prCounts.Pending || 0) + (prCounts.Draft || 0),
      prComplete: prCounts.Complete || 0,
      poActive: (poCounts.Generated || 0) + (poCounts.Sent || 0) + (poCounts['Partially Received'] || 0),
      poComplete: poCounts.Completed || 0,
    }),
    [prCounts, poCounts]
  );
  const vendorValueData = useMemo(
    () => buildVendorValueData(data.purchaseOrders || [], data.vendors || []),
    [data.purchaseOrders, data.vendors]
  );
  const statisticsRange = useMemo(() => {
    const dates = [
      ...(data.purchaseRequests || []).map(getRecordDate),
      ...(data.purchaseOrders || []).map(getRecordDate),
    ]
      .filter(Boolean)
      .map(value => new Date(value))
      .filter(date => !Number.isNaN(date.getTime()))
      .sort((a, b) => a - b);

    const formatDate = (date) => date.toLocaleDateString('en-GB').replace(/\//g, '/');
    if (dates.length === 0) return 'current data';
    return `${formatDate(dates[0])} to ${formatDate(dates[dates.length - 1])}`;
  }, [data.purchaseRequests, data.purchaseOrders]);

  const statisticsCards = useMemo(() => {
    const prs = data.purchaseRequests || [];
    const pos = data.purchaseOrders || [];
    const pendingPrValue = prs
      .filter(pr => ['Pending', 'Open', 'Partially PO Generated', 'Draft'].includes(pr.status))
      .reduce((sum, pr) => sum + getRecordAmount(pr), 0);
    const completedPrValue = prs
      .filter(pr => ['Complete', 'Completed'].includes(pr.status))
      .reduce((sum, pr) => sum + getRecordAmount(pr), 0);
    const pendingPoValue = pos
      .filter(po => !['Completed', 'Cancelled'].includes(po.status))
      .reduce((sum, po) => sum + getRecordAmount(po), 0);
    const completedPoValue = pos
      .filter(po => po.status === 'Completed')
      .reduce((sum, po) => sum + getRecordAmount(po), 0);
    const pendingAccountsValue = pos
      .filter(po => computeAccountsStatus(data.trackerEntries?.[po.id]?.accounts?.paymentSchedule) !== 'Complete')
      .reduce((sum, po) => sum + getRecordAmount(po), 0);
    const completedAccountsValue = pos
      .filter(po => computeAccountsStatus(data.trackerEntries?.[po.id]?.accounts?.paymentSchedule) === 'Complete')
      .reduce((sum, po) => sum + getRecordAmount(po), 0);

    return [
      {
        title: 'Purchase Request Summary',
        columns: [
          { label: 'Pending PRs', count: (prCounts.Pending || 0) + (prCounts.Draft || 0), amount: formatINR(pendingPrValue) },
          { label: 'Completed PRs', count: prCounts.Complete || 0, amount: formatINR(completedPrValue) },
          { label: 'Merged / Cancelled', count: (prCounts.Merged || 0) + (prCounts.Canceled || 0), amount: `${prCounts.All || 0} total` },
        ],
      },
      {
        title: 'Purchase Order Summary',
        columns: [
          { label: 'Pending POs', count: (poCounts.Draft || 0) + (poCounts.Generated || 0), amount: formatINR(pendingPoValue) },
          { label: 'Sent / Partial', count: (poCounts.Sent || 0) + (poCounts['Partially Received'] || 0), amount: `${poCounts.All || 0} total` },
          { label: 'Completed POs', count: poCounts.Completed || 0, amount: formatINR(completedPoValue) },
        ],
      },
      {
        title: 'Warehouse Summary',
        columns: [
          { label: 'Pending Inward', count: liveBreakdown.warehouse.Pending || 0, amount: `${liveBreakdown.total} orders` },
          { label: 'In Progress', count: liveBreakdown.warehouse['In Progress'] || 0, amount: 'active' },
          { label: 'Completed', count: liveBreakdown.warehouse.Complete || 0, amount: 'inward done' },
        ],
      },
      {
        title: 'Accounts Summary',
        columns: [
          { label: 'Outstanding', count: liveBreakdown.payment.Pending || 0, amount: formatINR(pendingAccountsValue) },
          { label: 'Partial Paid', count: liveBreakdown.payment.Partial || 0, amount: 'follow up' },
          { label: 'Completed', count: liveBreakdown.payment.Complete || 0, amount: formatINR(completedAccountsValue) },
        ],
      },
    ];
  }, [data.purchaseRequests, data.purchaseOrders, data.trackerEntries, prCounts, poCounts, liveBreakdown]);

  return (
    <div className="p-8 fade-in">
      {/* Page title */}
      <div className="mb-8 flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
            Good morning, Admin 👋
          </h1>
          <p className="text-sm mt-1" style={{ color: '#64748B' }}>
            Here's what's happening with your procurement today.
          </p>
        </div>
        <span
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0' }}
          data-testid="live-indicator"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          Live · Auto-updates
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-5">
        <PRStatusCard counts={prCounts} onSelect={openPurchaseRequests} />
        <POStatusCard counts={poCounts} onSelect={openPurchaseOrders} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
        <TrackerStatusCard
          title="Purchase Tracking"
          subtitle={`${purchaseTrackingCounts.Complete || 0} fully complete`}
          section="purchase"
          icon={ClipboardText}
          counts={purchaseTrackingCounts}
          gradient="linear-gradient(135deg, #2563EB, #1F5F99)"
          onSelect={openPurchaseTracker}
        />
        <ReportsStatusCard counts={reportsCounts} onSelect={openReports} />
      </div>

      <div className="hidden">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-bold" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
              Live PO Status Tracking
            </h2>
            <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
              Real-time breakdown across {liveBreakdown.total} active PO(s) — updates without reload
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: '#F1F5F9', color: '#64748B' }}>
              Total: {liveBreakdown.total}
            </span>
          </div>
        </div>

        {/* PO status row */}
        <div className="grid grid-cols-3 gap-4 mb-5">
          {[
            { label: 'Pending', value: liveBreakdown.breakdown.Pending, bg: '#FFFBEB', color: '#D97706', dot: '#F59E0B' },
            { label: 'In Progress', value: liveBreakdown.breakdown['In Progress'], bg: '#EFF6FF', color: '#2563EB', dot: '#3B82F6' },
            { label: 'Completed', value: liveBreakdown.breakdown.Completed, bg: '#F0FDF4', color: '#15803D', dot: '#10B981' },
          ].map(s => (
            <div key={s.label} className="rounded-lg p-4 flex items-center justify-between" style={{ background: s.bg }} data-testid={`po-status-${s.label.toLowerCase().replace(' ', '-')}`}>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.dot }} />
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: s.color }}>{s.label}</span>
              </div>
              <span className="text-2xl font-bold" style={{ color: s.color, fontFamily: 'Chivo, sans-serif' }}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Department status breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { title: 'Vendor Status',    icon: UsersThree, accent: '#3B82F6', bg: '#EFF6FF', counts: liveBreakdown.vendor },
            { title: 'Warehouse Status', icon: Truck,      accent: '#10B981', bg: '#F0FDF4', counts: liveBreakdown.warehouse },
            { title: 'Payment Status',   icon: Wallet,     accent: '#F59E0B', bg: '#FFFBEB', counts: liveBreakdown.payment },
          ].map(group => {
            const Ic = group.icon;
            return (
              <div key={group.title} className="border rounded-lg p-4" style={{ borderColor: '#E2E8F0' }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: group.bg }}>
                    <Ic size={15} weight="fill" style={{ color: group.accent }} />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#475569' }}>{group.title}</span>
                </div>
                <div className="space-y-2">
                  {Object.entries(group.counts).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between text-sm">
                      <span className="text-slate-500">{k}</span>
                      <span className="font-bold" style={{ color: '#0F172A' }}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dashboard Graphs */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-8">
        <div className="dashboard-graph-card bg-white rounded-xl border overflow-hidden">
          <h2 className="dashboard-graph-title">Orders by Status</h2>
          <div className="h-[300px] px-4 pb-4">
            {statusChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomTooltip />} />
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="58%"
                    outerRadius={100}
                    label={percentLabel}
                    labelLine={false}
                  >
                    {statusChartData.map((entry, index) => (
                      <Cell key={entry.name} fill={entry.color || CHART_PALETTE[index % CHART_PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm" style={{ color: '#94A3B8' }}>No order data yet</div>
            )}
          </div>
          <div className="dashboard-graph-legend">
            {statusChartData.map(item => (
              <span key={item.name}><i style={{ background: item.color }} />{item.name}</span>
            ))}
          </div>
        </div>

        <div className="dashboard-graph-card bg-white rounded-xl border overflow-hidden">
          <h2 className="dashboard-graph-title">Total PO Value by Vendor</h2>
          <div className="h-[300px] px-4 pb-4">
            {vendorValueData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vendorValueData} margin={{ top: 16, right: 12, left: 0, bottom: 42 }}>
                  <CartesianGrid stroke="#E6EAF0" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="vendor"
                    interval={0}
                    angle={-32}
                    textAnchor="end"
                    height={72}
                    tick={{ fontSize: 10, fill: '#64748B' }}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatINRCompact} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" name="PO Value" fill="#C8B7DE" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm" style={{ color: '#94A3B8' }}>No vendor PO value yet</div>
            )}
          </div>
        </div>

        <div className="dashboard-graph-card bg-white rounded-xl border overflow-hidden">
          <h2 className="dashboard-graph-title">Monthly Purchase Trend</h2>
          <div className="h-[300px] px-4 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData} margin={{ top: 16, right: 18, left: 0, bottom: 24 }}>
                <CartesianGrid stroke="#E6EAF0" strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatINRCompact} />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="poValue"
                  name="Monthly PO Value"
                  stroke="#86B4DD"
                  strokeWidth={3}
                  dot={{ fill: '#86B4DD', r: 4, strokeWidth: 1, stroke: '#FFFFFF' }}
                  activeDot={{ r: 6, fill: '#1F5F99', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="dashboard-graph-footer">
            <span>{formatINR(chartTotal)} total value</span>
            <span>{monthlyTrend >= 0 ? '+' : ''}{monthlyTrend}% this month</span>
          </div>
        </div>
      </div>

      <div className="statistics-panel mb-8">
        <div className="statistics-header">
          <div className="statistics-title-wrap">
            <h2>Procurement Statistics</h2>
            <p>Showing statistics from <strong>{statisticsRange}</strong></p>
          </div>
          <select aria-label="Statistics range" defaultValue="current" className="statistics-select">
            <option value="current">Current FY To Date</option>
            <option value="all">All Data</option>
          </select>
        </div>
        <div className="statistics-card-grid">
          {statisticsCards.map(card => (
            <div key={card.title} className="statistics-card">
              <h3>{card.title}</h3>
              <div className="statistics-columns">
                {card.columns.map(column => (
                  <div key={column.label} className="statistics-column">
                    <p>{column.label}</p>
                    <strong>{column.count}</strong>
                    <span>{column.amount}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PO Tracking Table */}
      <div
        className="live-tracking-card bg-white rounded-xl border overflow-hidden"
        style={{ borderColor: '#DDE6EF', boxShadow: '0 18px 42px rgba(19,35,58,0.08)' }}
      >
        <div className="relative px-6 py-5 border-b overflow-hidden" style={{ borderColor: '#E6EDF5', background: 'linear-gradient(135deg, #FFFFFF 0%, #F7FBFF 100%)' }}>
          <div className="live-tracking-sweep" />
          <div className="relative flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-600" />
                </span>
                <h2 className="text-base font-bold" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
                  Live PO Tracking
                </h2>
              </div>
              <p className="text-xs mt-1.5" style={{ color: '#7C8FA3' }}>Real-time purchase order movement across procurement, warehouse, and accounts</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="text-xs font-bold px-3 py-1.5 rounded-full"
                style={{ background: '#EAF3FB', color: '#1F5F99', border: '1px solid #CFE1F2' }}
              >
                {data.purchaseOrders.length} orders
              </span>
              <span
                className="text-xs font-bold px-3 py-1.5 rounded-full"
                style={{ background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0' }}
              >
                Live feed
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 border-b" style={{ borderColor: '#E6EDF5', background: '#FFFFFF' }}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            {[
              { label: 'Pending', value: liveBreakdown.breakdown.Pending, bg: '#FFFBEB', color: '#D97706', dot: '#F59E0B' },
              { label: 'In Progress', value: liveBreakdown.breakdown['In Progress'], bg: '#EFF6FF', color: '#2563EB', dot: '#3B82F6' },
              { label: 'Completed', value: liveBreakdown.breakdown.Completed, bg: '#F0FDF4', color: '#15803D', dot: '#10B981' },
            ].map(s => (
              <div
                key={s.label}
                className="rounded-lg p-4 flex items-center justify-between transition-all hover:-translate-y-0.5"
                style={{ background: s.bg, boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.03)' }}
                data-testid={`live-summary-${s.label.toLowerCase().replace(' ', '-')}`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.dot }} />
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: s.color }}>{s.label}</span>
                </div>
                <span className="text-2xl font-bold" style={{ color: s.color, fontFamily: 'Chivo, sans-serif' }}>{s.value}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { title: 'Vendor Status', icon: UsersThree, accent: '#3B82F6', bg: '#EFF6FF', counts: liveBreakdown.vendor },
              { title: 'Warehouse Status', icon: Truck, accent: '#10B981', bg: '#F0FDF4', counts: liveBreakdown.warehouse },
              { title: 'Payment Status', icon: Wallet, accent: '#F59E0B', bg: '#FFFBEB', counts: liveBreakdown.payment },
            ].map(group => {
              const Ic = group.icon;
              return (
                <div key={group.title} className="border rounded-lg p-4 bg-white" style={{ borderColor: '#DDE6EF' }}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: group.bg }}>
                      <Ic size={15} weight="fill" style={{ color: group.accent }} />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#475569' }}>{group.title}</span>
                  </div>
                  <div className="space-y-2">
                    {Object.entries(group.counts).map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between text-sm">
                        <span style={{ color: '#64748B' }}>{k}</span>
                        <span className="font-bold" style={{ color: '#0F172A' }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full" data-testid="live-po-tracking-table">
            <thead>
              <tr style={{ background: '#F4F7FA' }}>
                {['PO Details', 'Vendor', 'Tracking Pipeline', 'Current Stage', 'Total Amount'].map((h, i) => (
                  <th
                    key={h}
                    className={`text-xs font-semibold uppercase tracking-wider py-3.5 px-5 ${i === 4 ? 'text-right' : 'text-left'}`}
                    style={{ color: '#52677D', letterSpacing: '0.08em', borderBottom: '1px solid #DDE6EF' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.purchaseOrders.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center"
                        style={{ background: '#F1F5F9' }}
                      >
                        <FileText size={26} style={{ color: '#CBD5E1' }} />
                      </div>
                      <p className="text-sm font-medium" style={{ color: '#94A3B8' }}>No purchase orders yet</p>
                      <p className="text-xs" style={{ color: '#CBD5E1' }}>Create a purchase request to get started</p>
                    </div>
                  </td>
                </tr>
              ) : (
                data.purchaseOrders.map((po, idx) => {
                  const vendor = data.vendors.find(v => v.id === po.vendorId);
                  const grns = data.grns.filter(g => g.poId === po.id);
                  const invoices = data.invoices.filter(inv => inv.poId === po.id);
                  const sc = PO_STATUS_COLORS[po.status] || { bg: '#F1F5F9', text: '#475569' };
                  const tracking = getTrackingMeta(po, grns, invoices, data.trackerEntries?.[po.id]);

                  return (
                    <tr
                      key={po.id}
                      className="tracking-row data-row"
                      style={{ background: '#FFFFFF', borderBottom: '1px solid #EDF2F7', animationDelay: `${idx * 55}ms` }}
                      data-testid={`po-row-${po.id}`}
                    >
                      <td className="py-4 px-5 align-middle min-w-[180px]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: '#EAF3FB', color: '#1F5F99' }}>
                            <FileText size={18} weight="fill" />
                          </div>
                          <div>
                            <span className="block text-sm font-extrabold" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>{po.poNumber}</span>
                            <span className="badge mt-1" style={{ background: sc.bg, color: sc.text }}>{po.status}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 align-middle min-w-[210px]">
                        <span className="block text-sm font-semibold" style={{ color: '#26384D' }}>{vendor?.name || 'N/A'}</span>
                        <span className="text-xs" style={{ color: '#7C8FA3' }}>{tracking.grnStatus} | {tracking.paymentStatus} payment</span>
                      </td>
                      <td className="py-4 px-5 align-middle min-w-[330px]">
                        <div className="tracking-pipeline">
                          <div className="tracking-progress-track">
                            <div
                              className="tracking-progress-fill"
                              style={{ width: `${tracking.progress}%`, background: `linear-gradient(90deg, ${tracking.tone.line}, #10B981)` }}
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            {TRACKING_STAGES.map((stage, stageIdx) => {
                              const StageIcon = stage.icon;
                              const isDone = tracking.completedSteps[stageIdx];
                              const isActive = !isDone && tracking.completedSteps.slice(0, stageIdx).every(Boolean);
                              return (
                                <div key={stage.key} className="relative flex flex-col items-center gap-1.5">
                                  <span
                                    className={`tracking-stage-dot ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}
                                    style={isDone ? { background: tracking.tone.line, borderColor: tracking.tone.line } : undefined}
                                  >
                                    <StageIcon size={15} weight="fill" />
                                  </span>
                                  <span className="text-[11px] font-bold" style={{ color: isDone ? '#13233A' : '#7C8FA3' }}>
                                    {stage.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 align-middle min-w-[160px]">
                        <span
                          className="badge gap-1.5"
                          style={{ background: tracking.tone.bg, color: tracking.tone.text, borderColor: 'rgba(15, 23, 42, 0.06)' }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full live-stage-dot" style={{ background: tracking.tone.line }} />
                          {tracking.currentLabel}
                        </span>
                        <div className="mt-2 text-xs font-semibold" style={{ color: '#7C8FA3' }}>
                          {tracking.progress}% complete
                        </div>
                      </td>
                      <td className="py-4 px-5 text-right align-middle min-w-[140px]">
                        <span className="text-base font-extrabold" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
                          ₹{po.totalAmount?.toLocaleString('en-IN') || '0'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
