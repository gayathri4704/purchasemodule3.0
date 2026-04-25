import React, { useMemo, useState } from 'react';
import { useERP, paymentTermsSummary } from '../context/ERPContext';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { FileXls, Printer, FunnelSimple, ArrowCounterClockwise } from '@phosphor-icons/react';
import { toast } from 'sonner';

const computePaid = (schedule = []) =>
  schedule.filter(s => s.paid).reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

export const POLedger = () => {
  const { data } = useERP();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [vendorId, setVendorId] = useState('All');

  const rows = useMemo(() => {
    const list = (data.purchaseOrders || []).map(po => {
      const vendor = data.vendors.find(v => v.id === po.vendorId);
      const entry = data.trackerEntries?.[po.id] || {};
      const paid = computePaid(entry.accounts?.paymentSchedule);
      const total = Number(po.totalAmount || 0);
      return {
        po,
        vendorName: vendor?.name || '—',
        debit: total,
        credit: paid,
        balance: total - paid
      };
    });
    return list.sort((a, b) => (a.po.poDate || '').localeCompare(b.po.poDate || ''));
  }, [data.purchaseOrders, data.vendors, data.trackerEntries]);

  const filtered = useMemo(() => rows.filter(r => {
    const d = r.po.poDate || '';
    if (from && d && d < from) return false;
    if (to && d && d > to) return false;
    if (vendorId !== 'All' && r.po.vendorId !== vendorId) return false;
    return true;
  }), [rows, from, to, vendorId]);

  const totals = useMemo(() => filtered.reduce((acc, r) => ({
    debit: acc.debit + r.debit,
    credit: acc.credit + r.credit,
    balance: acc.balance + r.balance
  }), { debit: 0, credit: 0, balance: 0 }), [filtered]);

  const reset = () => { setFrom(''); setTo(''); setVendorId('All'); };

  const exportCSV = () => {
    if (filtered.length === 0) { toast.error('No rows to export'); return; }
    const header = ['Date', 'PO Number', 'Vendor', 'Payment Terms', 'Debit (PO)', 'Credit (Paid)', 'Balance'];
    const csv = [
      header.join(','),
      ...filtered.map(r => [
        r.po.poDate || '',
        r.po.poNumber || '',
        `"${r.vendorName.replace(/"/g, '""')}"`,
        `"${(paymentTermsSummary(r.po.paymentTerms) || '').replace(/"/g, '""')}"`,
        r.debit, r.credit, r.balance
      ].join(','))
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PO_Ledger_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} row(s) to CSV`);
  };

  return (
    <div className="p-8 fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: '#0F172A', fontFamily: 'Chivo, sans-serif' }}>
          PO Ledger
        </h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Date-wise PO ledger with running debit, credit and balance amounts.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        <div className="bg-white border border-slate-100 rounded-xl p-4" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total PO Value</div>
          <div className="text-xl font-bold text-slate-900 mt-1">₹{totals.debit.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Paid</div>
          <div className="text-xl font-bold text-emerald-600 mt-1">₹{totals.credit.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-4" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Outstanding</div>
          <div className="text-xl font-bold text-amber-600 mt-1">₹{totals.balance.toLocaleString('en-IN')}</div>
        </div>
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
            <Input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div>
            <Label>To Date</Label>
            <Input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <div>
            <Label>Vendor</Label>
            <Select value={vendorId} onValueChange={setVendorId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Vendors</SelectItem>
                {data.vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={reset} variant="outline" className="h-10 text-xs">
              <ArrowCounterClockwise size={14} className="mr-1.5" /> Reset
            </Button>
            <Button onClick={exportCSV} variant="outline" className="h-10 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50">
              <FileXls size={14} className="mr-1.5" /> Excel
            </Button>
          </div>
        </div>
      </div>

      {/* Ledger table */}
      <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: '#E2E8F0', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead style={{ background: '#F8FAFC' }}>
              <tr>
                {['Date', 'PO Number', 'Vendor', 'Payment Terms', 'Debit (PO)', 'Credit (Paid)', 'Balance'].map((h, i) => (
                  <th key={h} className={`text-xs font-semibold uppercase tracking-wider py-3 px-4 ${i >= 4 ? 'text-right' : 'text-left'}`}
                      style={{ color: '#94A3B8', borderBottom: '1px solid #F1F5F9' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-10 text-sm text-slate-400">No entries match the filters</td></tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={r.po.id} style={{ background: idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA', borderBottom: '1px solid #F8FAFC' }}>
                    <td className="py-3 px-4 text-sm text-slate-600">{r.po.poDate || '—'}</td>
                    <td className="py-3 px-4 text-sm font-semibold text-slate-900">{r.po.poNumber || '—'}</td>
                    <td className="py-3 px-4 text-sm text-slate-700">{r.vendorName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[260px] truncate" title={paymentTermsSummary(r.po.paymentTerms)}>
                      {paymentTermsSummary(r.po.paymentTerms) || '—'}
                    </td>
                    <td className="py-3 px-4 text-sm text-right font-semibold text-slate-900">₹{r.debit.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-sm text-right font-semibold text-emerald-700">₹{r.credit.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-sm text-right font-bold" style={{ color: r.balance > 0 ? '#B45309' : '#15803D' }}>
                      ₹{r.balance.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot style={{ background: '#F8FAFC' }}>
                <tr>
                  <td colSpan="4" className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-700">Totals</td>
                  <td className="py-3 px-4 text-sm text-right font-bold text-slate-900">₹{totals.debit.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-sm text-right font-bold text-emerald-700">₹{totals.credit.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-sm text-right font-bold text-amber-700">₹{totals.balance.toLocaleString('en-IN')}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default POLedger;
