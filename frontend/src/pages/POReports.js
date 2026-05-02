import React, { useEffect, useState, useMemo } from 'react';
import { useERP, paymentTermsSummary } from '../context/ERPContext';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import {
  FileText, FileXls, Printer, FunnelSimple, ArrowCounterClockwise,
  MagnifyingGlass, EnvelopeSimple, ClockClockwise,
  Wallet, Bank, HourglassMedium, ListChecks
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useSearchParams } from 'react-router-dom';
import { POTrackingModal } from '../components/POTrackingModal';

function computeAccountsStatus(schedule) {
  if (!schedule || schedule.length === 0) return 'Pending';
  if (schedule.every(s => s.paid)) return 'Complete';
  if (schedule.some(s => s.paid)) return 'Partial';
  return 'Pending';
}

const computePaid = (schedule = []) =>
  schedule.filter(s => s.paid).reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

const STATUS_OPTIONS = ['All', 'Draft', 'Generated', 'Sent', 'Partially Received', 'Completed', 'Cancelled'];
const PAYMENT_STATUS_OPTIONS = ['All', 'Pending', 'Partial', 'Complete'];
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const REPORT_TABS = [
  { key: 'all',       label: 'All POs' },
  { key: 'pending',   label: 'PO Wise Invoice Pending Reports' },
  { key: 'invoice',   label: 'PO Wise Invoice Report' },
  { key: 'cancelled', label: 'Cancelled Report' }
];

const STATUS_COLORS = {
  Pending:    { bg: '#FFF4D6', color: '#C27803' },
  Partial:    { bg: '#FFF4D6', color: '#B7791F' },
  Complete:   { bg: '#E8F6F0', color: '#16815F' },
  Completed:  { bg: '#E8F6F0', color: '#16815F' },
  Acknowledged: { bg: '#EAF3FB', color: '#1F5F99' },
  Draft:      { bg: '#EEF3F8', color: '#52677D' },
  Generated:  { bg: '#EAF3FB', color: '#1F5F99' },
  Sent:       { bg: '#EAF3FB', color: '#2563A7' },
  'Partially Received': { bg: '#FFF4D6', color: '#C27803' },
  Cancelled:  { bg: '#FDECEC', color: '#B42318' },
};

const Chip = ({ status }) => {
  const sc = STATUS_COLORS[status] || { bg: '#F1F5F9', color: '#475569' };
  return (
    <span className="inline-flex px-2.5 py-1 text-xs font-bold rounded-full border" style={{ background: sc.bg, color: sc.color, borderColor: 'rgba(19,35,58,0.06)' }}>
      {status || '—'}
    </span>
  );
};

const SummaryCard = ({ icon: Icon, label, value, accent }) => (
  <div className="bg-white border rounded-xl p-4 flex items-center gap-3" style={{ borderColor: 'var(--erp-border)', boxShadow: '0 8px 22px rgba(19,35,58,0.055)' }}>
    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: accent.bg }}>
      <Icon size={18} weight="bold" style={{ color: accent.color }} />
    </div>
    <div className="min-w-0">
      <div className="text-[10px] font-bold uppercase tracking-widest truncate" style={{ color: '#7C8FA3' }}>{label}</div>
      <div className="text-lg font-bold truncate" style={{ color: 'var(--erp-text)' }}>{value}</div>
    </div>
  </div>
);

export const POReports = () => {
  const { data } = useERP();
  const [searchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const getValidReportTab = (tab) => REPORT_TABS.some(t => t.key === tab) ? tab : 'all';

  const [activeTab, setActiveTab] = useState(() => getValidReportTab(tabFromUrl));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [vendorId, setVendorId] = useState('All');
  const [status, setStatus] = useState('All');
  const [paymentStatus, setPaymentStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [trackPO, setTrackPO] = useState(null);

  useEffect(() => {
    setActiveTab(getValidReportTab(tabFromUrl));
    setPage(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabFromUrl]);

  const allRows = useMemo(() => {
    return (data.purchaseOrders || []).map(po => {
      const vendor = data.vendors.find(v => v.id === po.vendorId);
      const entry = data.trackerEntries?.[po.id] || {};
      const accounts = entry.accounts || {};
      const paid = computePaid(accounts.paymentSchedule);
      return {
        po,
        vendorName: vendor?.name || '—',
        vendorStatus: entry.vendor?.status || 'Pending',
        warehouseStatus: entry.warehouse?.status || 'Pending',
        paymentStatus: computeAccountsStatus(accounts.paymentSchedule),
        paid,
        pending: Number(po.totalAmount || 0) - paid
      };
    });
  }, [data.purchaseOrders, data.vendors, data.trackerEntries]);

  // Tab filter is applied first (it can override dropdown filters semantically)
  const tabRows = useMemo(() => {
    switch (activeTab) {
      case 'pending':   return allRows.filter(r => r.po.status !== 'Cancelled' && r.paymentStatus !== 'Complete');
      case 'invoice':   return allRows.filter(r => r.po.status !== 'Cancelled' && r.paid > 0);
      case 'cancelled': return allRows.filter(r => r.po.status === 'Cancelled');
      default:          return allRows;
    }
  }, [allRows, activeTab]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabRows.filter(r => {
      const d = r.po.poDate || '';
      if (from && d && d < from) return false;
      if (to && d && d > to) return false;
      if (vendorId !== 'All' && r.po.vendorId !== vendorId) return false;
      if (status !== 'All' && r.po.status !== status) return false;
      if (paymentStatus !== 'All' && r.paymentStatus !== paymentStatus) return false;
      if (q) {
        const hay = [
          r.po.poNumber, r.po.source_pr_number, r.po.sourcePRNumber,
          r.vendorName, r.po.poDate, paymentTermsSummary(r.po.paymentTerms)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tabRows, from, to, vendorId, status, paymentStatus, search]);

  const totals = useMemo(() => filtered.reduce((acc, r) => ({
    count: acc.count + 1,
    amount: acc.amount + Number(r.po.totalAmount || 0),
    paid: acc.paid + r.paid,
    pending: acc.pending + Math.max(0, r.pending)
  }), { count: 0, amount: 0, paid: 0, pending: 0 }), [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const reset = () => {
    setFrom(''); setTo(''); setVendorId('All');
    setStatus('All'); setPaymentStatus('All');
    setSearch(''); setPage(1);
  };

  const exportCSV = () => {
    if (filtered.length === 0) { toast.error('No rows to export'); return; }
    const header = ['S.No', 'PO Number', 'Source PR', 'PO Date', 'Vendor', 'Payment Terms', 'Total Amount', 'Paid', 'Pending', 'PO Status', 'Vendor Status', 'Warehouse Status', 'Payment Status'];
    const csv = [
      header.join(','),
      ...filtered.map((r, i) => [
        i + 1,
        r.po.poNumber || '',
        r.po.source_pr_number || r.po.sourcePRNumber || '',
        r.po.poDate || '',
        `"${r.vendorName.replace(/"/g, '""')}"`,
        `"${(paymentTermsSummary(r.po.paymentTerms) || '').replace(/"/g, '""')}"`,
        r.po.totalAmount || 0,
        r.paid,
        r.pending,
        r.po.status || '',
        r.vendorStatus,
        r.warehouseStatus,
        r.paymentStatus
      ].join(','))
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PO_Report_${activeTab}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} row(s) to CSV`);
  };

  const exportPDF = () => {
    if (filtered.length === 0) { toast.error('No rows to export'); return; }
    const w = window.open('', '_blank');
    const rowsHtml = filtered.map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${r.po.poNumber || ''}</td>
        <td>${r.po.source_pr_number || r.po.sourcePRNumber || ''}</td>
        <td>${r.po.poDate || ''}</td>
        <td>${r.vendorName}</td>
        <td>${paymentTermsSummary(r.po.paymentTerms) || ''}</td>
        <td style="text-align:right">₹${(r.po.totalAmount || 0).toLocaleString('en-IN')}</td>
        <td>${r.po.status || ''}</td>
        <td>${r.vendorStatus}</td>
        <td>${r.warehouseStatus}</td>
        <td>${r.paymentStatus}</td>
      </tr>
    `).join('');
    w.document.write(`
      <html><head><title>PO Report</title>
      <style>
        body { font-family: 'IBM Plex Sans', Arial, sans-serif; padding: 24px; color: #0F172A; }
        h1 { font-size: 18px; margin-bottom: 6px; }
        p { font-size: 12px; color: #64748B; margin: 0 0 18px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #CBD5E1; padding: 6px 8px; font-size: 11px; text-align: left; }
        th { background: #F1F5F9; font-weight: 600; }
        tfoot td { font-weight: 700; background: #F8FAFC; }
      </style>
      </head><body>
        <h1>Purchase Order Report — ${REPORT_TABS.find(t => t.key === activeTab)?.label}</h1>
        <p>Generated ${new Date().toLocaleString()} · ${filtered.length} record(s) · Total ₹${totals.amount.toLocaleString('en-IN')} · Paid ₹${totals.paid.toLocaleString('en-IN')} · Pending ₹${totals.pending.toLocaleString('en-IN')}</p>
        <table>
          <thead><tr>
            <th>S.No</th><th>PO Number</th><th>Source PR</th><th>PO Date</th><th>Vendor</th>
            <th>Payment Terms</th><th>Total Amount</th><th>PO Status</th>
            <th>Vendor Status</th><th>Warehouse Status</th><th>Payment Status</th>
          </tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body></html>
    `);
    w.document.close();
    w.focus();
    w.print();
  };

  const sendToMail = () => {
    if (filtered.length === 0) { toast.error('No rows to send'); return; }
    toast.success(`Report queued to mail (${filtered.length} POs) — MOCKED`);
  };

  return (
    <div className="p-6 lg:p-8 fade-in">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--erp-text)', fontFamily: 'Chivo, sans-serif' }}>
            PO Reports
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--erp-muted)' }}>
            Filter, review and export purchase orders for management reporting.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={sendToMail} variant="outline" className="h-9 text-xs" data-testid="send-mail-btn">
            <EnvelopeSimple size={15} className="mr-1.5" /> Send to Mail
          </Button>
          <Button onClick={exportCSV} variant="outline" className="h-9 text-xs" data-testid="export-csv-btn">
            <FileXls size={15} className="mr-1.5" /> Export Excel
          </Button>
          <Button onClick={exportPDF} className="h-9 text-xs" data-testid="export-pdf-btn">
            <Printer size={15} className="mr-1.5" /> Export PDF
          </Button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="bg-white border rounded-xl mb-5 px-2 py-2" style={{ borderColor: 'var(--erp-border)', boxShadow: '0 8px 22px rgba(19,35,58,0.055)' }}>
        <div className="flex items-center gap-2 overflow-x-auto" data-testid="po-reports-subtabs">
          {REPORT_TABS.map(t => {
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => { setActiveTab(t.key); setPage(1); }}
                className="relative inline-flex items-center px-3 py-2 text-xs font-bold whitespace-nowrap rounded-md transition-colors"
                style={{
                  color: isActive ? '#FFFFFF' : '#52677D',
                  background: isActive ? 'var(--erp-primary)' : '#EEF3F8',
                  border: isActive ? '1px solid var(--erp-primary-strong)' : '1px solid #DDE6EF'
                }}
                data-testid={`report-tab-${t.key}`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <SummaryCard icon={Wallet}        label="Total PO Value" value={`₹${totals.amount.toLocaleString('en-IN')}`} accent={{ bg: '#EEF2FF', color: '#4338CA' }} />
        <SummaryCard icon={Bank}          label="Paid Amount"    value={`₹${totals.paid.toLocaleString('en-IN')}`}   accent={{ bg: '#ECFDF5', color: '#047857' }} />
        <SummaryCard icon={HourglassMedium} label="Pending Amount" value={`₹${totals.pending.toLocaleString('en-IN')}`} accent={{ bg: '#FFFBEB', color: '#B45309' }} />
        <SummaryCard icon={ListChecks}    label="Total PO Count" value={totals.count.toLocaleString('en-IN')}        accent={{ bg: '#EFF6FF', color: '#1D4ED8' }} />
      </div>

      {/* Filters */}
      <div className="bg-white border rounded-xl p-5 mb-5" style={{ borderColor: 'var(--erp-border)', boxShadow: '0 8px 22px rgba(19,35,58,0.055)' }}>
        <div className="flex items-center gap-2 mb-4">
          <FunnelSimple size={16} style={{ color: '#7C8FA3' }} />
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: '#7C8FA3' }}>Filters</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <Label>From Date</Label>
            <Input type="date" value={from} onChange={e => setFrom(e.target.value)} data-testid="report-from-date" />
          </div>
          <div>
            <Label>To Date</Label>
            <Input type="date" value={to} onChange={e => setTo(e.target.value)} data-testid="report-to-date" />
          </div>
          <div>
            <Label>Vendor</Label>
            <Select value={vendorId} onValueChange={setVendorId}>
              <SelectTrigger data-testid="report-vendor-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Vendors</SelectItem>
                {data.vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>PO Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger data-testid="report-status-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Payment Status</Label>
            <Select value={paymentStatus} onValueChange={setPaymentStatus}>
              <SelectTrigger data-testid="report-payment-status-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-4">
          <Button onClick={() => setPage(1)} className="h-9 text-xs" data-testid="apply-filter-btn">
            <FunnelSimple size={14} className="mr-1.5" /> Filter
          </Button>
          <Button onClick={reset} variant="outline" className="h-9 text-xs" data-testid="reset-filter-btn">
            <ArrowCounterClockwise size={14} className="mr-1.5" /> Reset
          </Button>
        </div>
      </div>

      {/* Search + Entries */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#52677D' }}>
          <span>Show</span>
          <Select value={String(pageSize)} onValueChange={v => { setPageSize(Number(v)); setPage(1); }}>
            <SelectTrigger className="h-8 w-20" data-testid="page-size-select"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
            </SelectContent>
          </Select>
          <span>entries</span>
        </div>
        <div className="relative">
          <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#7C8FA3' }} />
          <Input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search PO, PR, vendor, terms…"
            className="h-9 w-72 pl-8"
            data-testid="report-search-input"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: 'var(--erp-border)', boxShadow: '0 8px 22px rgba(19,35,58,0.055)' }}>
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="po-reports-table">
            <thead style={{ background: '#F4F7FA' }}>
              <tr>
                {['S.No', 'PO Number', 'Source PR', 'PO Date', 'Vendor', 'Payment Terms', 'Total Amount', 'PO Status', 'Vendor Status', 'Warehouse Status', 'Payment Status', 'Action'].map((h, i) => (
                  <th key={h} className={`text-xs font-semibold uppercase tracking-wider py-3 px-4 ${i === 6 ? 'text-right' : i === 11 ? 'text-center' : 'text-left'}`}
                      style={{ color: '#52677D', letterSpacing: '0.06em', borderBottom: '1px solid var(--erp-border)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan="12" className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: '#EEF3F8' }}>
                        <FileText size={24} style={{ color: '#B7C6D6' }} />
                      </div>
                      <p className="text-sm font-medium" style={{ color: '#7C8FA3' }}>No POs match the filters</p>
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map((r, idx) => {
                  const sn = (safePage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={r.po.id} className="data-row" style={{ background: idx % 2 === 0 ? '#FFFFFF' : '#FAFBFC', borderBottom: '1px solid #EDF2F7' }}>
                      <td className="py-3 px-4 text-xs text-slate-500">{sn}</td>
                      <td className="py-3 px-4 text-sm font-semibold" style={{ color: 'var(--erp-text)' }}>{r.po.poNumber || <span className="text-slate-400 italic">Draft</span>}</td>
                      <td className="py-3 px-4 text-xs" style={{ color: '#64748B' }}>{r.po.source_pr_number || r.po.sourcePRNumber || '—'}</td>
                      <td className="py-3 px-4 text-sm" style={{ color: '#475569' }}>{r.po.poDate || '—'}</td>
                      <td className="py-3 px-4 text-sm" style={{ color: '#374151' }}>{r.vendorName}</td>
                      <td className="py-3 px-4 text-xs max-w-[220px] truncate" title={paymentTermsSummary(r.po.paymentTerms)} style={{ color: '#475569' }}>
                        {paymentTermsSummary(r.po.paymentTerms) || '—'}
                      </td>
                      <td className="py-3 px-4 text-sm text-right font-bold" style={{ color: '#0F172A' }}>₹{(r.po.totalAmount || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4"><Chip status={r.po.status} /></td>
                      <td className="py-3 px-4"><Chip status={r.vendorStatus} /></td>
                      <td className="py-3 px-4"><Chip status={r.warehouseStatus} /></td>
                      <td className="py-3 px-4"><Chip status={r.paymentStatus} /></td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setTrackPO(r.po)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors"
                          style={{ color: 'var(--erp-primary)', background: 'var(--erp-info-soft)', borderColor: '#BFD4EA' }}
                          data-testid={`track-po-${r.po.id}`}
                        >
                          <ClockClockwise size={13} weight="bold" /> Track
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t text-xs" style={{ borderColor: '#EDF2F7', color: '#52677D' }}>
            <span>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length} entries
            </span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} className="h-7 px-3 text-xs">Prev</Button>
              <span className="font-semibold">Page {safePage} / {totalPages}</span>
              <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))} className="h-7 px-3 text-xs">Next</Button>
            </div>
          </div>
        )}
      </div>

      <POTrackingModal open={!!trackPO} onOpenChange={(v) => !v && setTrackPO(null)} po={trackPO} />
    </div>
  );
};
