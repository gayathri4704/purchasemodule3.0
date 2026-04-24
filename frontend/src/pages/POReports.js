import React, { useState, useMemo } from 'react';
import { useERP, paymentTermsSummary } from '../context/ERPContext';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { FileText, FileXls, Printer, FunnelSimple } from '@phosphor-icons/react';
import { toast } from 'sonner';

function computeAccountsStatus(schedule) {
  if (!schedule || schedule.length === 0) return 'Pending';
  if (schedule.every(s => s.paid)) return 'Complete';
  if (schedule.some(s => s.paid)) return 'Partial';
  return 'Pending';
}

const STATUS_OPTIONS = ['All', 'Draft', 'Generated', 'Sent', 'Partially Received', 'Completed'];

const STATUS_COLORS = {
  Pending:    { bg: '#FFFBEB', color: '#D97706' },
  Partial:    { bg: '#FEF3C7', color: '#B45309' },
  Complete:   { bg: '#F0FDF4', color: '#15803D' },
  Completed:  { bg: '#F0FDF4', color: '#15803D' },
  Acknowledged: { bg: '#EFF6FF', color: '#1D4ED8' },
  Draft:      { bg: '#F1F5F9', color: '#475569' },
  Generated:  { bg: '#EFF6FF', color: '#2563EB' },
  Sent:       { bg: '#EEF2FF', color: '#4338CA' },
  'Partially Received': { bg: '#FFFBEB', color: '#D97706' },
};

const Chip = ({ status }) => {
  const sc = STATUS_COLORS[status] || { bg: '#F1F5F9', color: '#475569' };
  return (
    <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full" style={{ background: sc.bg, color: sc.color }}>
      {status || '—'}
    </span>
  );
};

export const POReports = () => {
  const { data } = useERP();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [vendorId, setVendorId] = useState('All');
  const [status, setStatus] = useState('All');

  const rows = useMemo(() => {
    return (data.purchaseOrders || []).map(po => {
      const vendor = data.vendors.find(v => v.id === po.vendorId);
      const entry = data.trackerEntries?.[po.id] || {};
      const accounts = entry.accounts || {};
      return {
        po,
        vendorName: vendor?.name || '—',
        vendorStatus: entry.vendor?.status || 'Pending',
        warehouseStatus: entry.warehouse?.status || 'Pending',
        paymentStatus: computeAccountsStatus(accounts.paymentSchedule)
      };
    });
  }, [data.purchaseOrders, data.vendors, data.trackerEntries]);

  const filtered = useMemo(() => {
    return rows.filter(r => {
      const d = r.po.poDate || '';
      if (from && d && d < from) return false;
      if (to && d && d > to) return false;
      if (vendorId !== 'All' && r.po.vendorId !== vendorId) return false;
      if (status !== 'All' && r.po.status !== status) return false;
      return true;
    });
  }, [rows, from, to, vendorId, status]);

  const totals = useMemo(() => ({
    count: filtered.length,
    amount: filtered.reduce((s, r) => s + (r.po.totalAmount || 0), 0)
  }), [filtered]);

  const exportCSV = () => {
    if (filtered.length === 0) { toast.error('No rows to export'); return; }
    const header = ['PO Number', 'PO Date', 'Vendor', 'Total Amount', 'PO Status', 'Vendor Status', 'Warehouse Status', 'Payment Status'];
    const csv = [
      header.join(','),
      ...filtered.map(r => [
        r.po.poNumber || '',
        r.po.poDate || '',
        `"${r.vendorName.replace(/"/g, '""')}"`,
        r.po.totalAmount || 0,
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
    a.download = `PO_Report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} row(s) to CSV`);
  };

  const exportPDF = () => {
    if (filtered.length === 0) { toast.error('No rows to export'); return; }
    const w = window.open('', '_blank');
    const rowsHtml = filtered.map(r => `
      <tr>
        <td>${r.po.poNumber || ''}</td>
        <td>${r.po.poDate || ''}</td>
        <td>${r.vendorName}</td>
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
        <h1>Purchase Order Report</h1>
        <p>Generated ${new Date().toLocaleString()} · ${filtered.length} record(s) · Total ₹${totals.amount.toLocaleString('en-IN')}</p>
        <table>
          <thead><tr>
            <th>PO Number</th><th>PO Date</th><th>Vendor</th><th>Total Amount</th>
            <th>PO Status</th><th>Vendor Status</th><th>Warehouse Status</th><th>Payment Status</th>
          </tr></thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot><tr>
            <td colspan="3">Totals</td>
            <td style="text-align:right">₹${totals.amount.toLocaleString('en-IN')}</td>
            <td colspan="4">${filtered.length} PO(s)</td>
          </tr></tfoot>
        </table>
      </body></html>
    `);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="p-8 fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
          PO Reports
        </h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Filter, review and export purchase orders for management reporting.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-100 rounded-xl p-5 mb-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <div className="flex items-center gap-2 mb-4">
          <FunnelSimple size={16} className="text-slate-400" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Filters</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
        </div>
      </div>

      {/* Summary + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="px-3 py-1.5 rounded-full bg-blue-100 text-blue-700 font-semibold text-xs">
            {totals.count} PO(s)
          </span>
          <span className="text-slate-500">Total Value:</span>
          <span className="font-bold text-slate-900">₹{totals.amount.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={exportCSV} variant="outline" className="h-9 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50" data-testid="export-csv-btn">
            <FileXls size={15} className="mr-1.5" />
            Export Excel (CSV)
          </Button>
          <Button onClick={exportPDF} className="h-9 text-xs bg-slate-900 hover:bg-slate-800 text-white" data-testid="export-pdf-btn">
            <Printer size={15} className="mr-1.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: '#E2E8F0', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="po-reports-table">
            <thead style={{ background: '#F8FAFC' }}>
              <tr>
                {['PO Number', 'Source PR', 'PO Date', 'Vendor', 'Payment Terms', 'Total Amount', 'PO Status', 'Vendor Status', 'Warehouse Status', 'Payment Status'].map((h, i) => (
                  <th
                    key={h}
                    className={`text-xs font-semibold uppercase tracking-wider py-3 px-4 ${i === 5 ? 'text-right' : 'text-left'}`}
                    style={{ color: '#94A3B8', letterSpacing: '0.06em', borderBottom: '1px solid #F1F5F9' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="10" className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: '#F1F5F9' }}>
                        <FileText size={24} style={{ color: '#CBD5E1' }} />
                      </div>
                      <p className="text-sm font-medium" style={{ color: '#94A3B8' }}>No POs match the filters</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={r.po.id} style={{ background: idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA', borderBottom: '1px solid #F8FAFC' }}>
                    <td className="py-3 px-4 text-sm font-semibold" style={{ color: '#0F172A' }}>{r.po.poNumber || <span className="text-slate-400 italic">Draft</span>}</td>
                    <td className="py-3 px-4 text-xs" style={{ color: '#64748B' }}>{r.po.source_pr_number || r.po.sourcePRNumber || '—'}</td>
                    <td className="py-3 px-4 text-sm" style={{ color: '#475569' }}>{r.po.poDate || '—'}</td>
                    <td className="py-3 px-4 text-sm" style={{ color: '#374151' }}>{r.vendorName}</td>
                    <td className="py-3 px-4 text-xs max-w-[200px] truncate" title={paymentTermsSummary(r.po.paymentTerms)} style={{ color: '#475569' }}>
                      {paymentTermsSummary(r.po.paymentTerms) || '—'}
                    </td>
                    <td className="py-3 px-4 text-sm text-right font-bold" style={{ color: '#0F172A' }}>₹{(r.po.totalAmount || 0).toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4"><Chip status={r.po.status} /></td>
                    <td className="py-3 px-4"><Chip status={r.vendorStatus} /></td>
                    <td className="py-3 px-4"><Chip status={r.warehouseStatus} /></td>
                    <td className="py-3 px-4"><Chip status={r.paymentStatus} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
