import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../context/ERPContext';
import { Eye, X, Plus, Trash, MagnifyingGlass, CheckCircle, XCircle, Wallet, Clock } from '@phosphor-icons/react';
import { PODetailView } from '../components/PODetailView';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { useSearchParams } from 'react-router-dom';

const WAREHOUSE_TEAM = ['R. Selvam', 'M. Prabhu', 'K. Raj', 'S. Kumar', 'B. Anand'];
const ACCOUNTS_TEAM  = ['P. Kumar', 'S. Meena', 'A. Ravi', 'G. Priya', 'N. Sathish'];

const TRACKER_VIEWS = [
  { key: 'completed_order', label: 'Completed Order', icon: CheckCircle },
  { key: 'cancelled_order', label: 'Cancelled Order', icon: XCircle },
  { key: 'payment_complete', label: 'Payment Complete', icon: Wallet },
  { key: 'pending_payment', label: 'Pending Payment', icon: Clock },
];

const STATUS_COLORS = {
  Pending:      'bg-amber-100 text-amber-700 border-amber-200',
  Partial:      'bg-orange-100 text-orange-700 border-orange-200',
  Acknowledged: 'bg-blue-100 text-blue-700 border-blue-200',
  Complete:     'bg-emerald-100 text-emerald-700 border-emerald-200',
  Completed:    'bg-emerald-100 text-emerald-700 border-emerald-200',
  Cancelled:    'bg-red-100 text-red-700 border-red-200',
  Canceled:     'bg-red-100 text-red-700 border-red-200',
};

function computeAccountsStatus(schedule) {
  if (!schedule || schedule.length === 0) return 'Pending';
  if (schedule.every(s => s.paid)) return 'Complete';
  if (schedule.some(s => s.paid)) return 'Partial';
  return 'Pending';
}

function computeOverallStatus(vStatus, wStatus, aStatus) {
  const norm = s => (s === 'Completed' || s === 'Complete' || s === 'Acknowledged') ? 'Complete' : (s || 'Pending');
  const all = [norm(vStatus), norm(wStatus), norm(aStatus)];
  if (all.every(s => s === 'Complete')) return 'Complete';
  if (all.some(s => s !== 'Pending')) return 'Partial';
  return 'Pending';
}

function StatusChip({ status }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLORS[status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
      {status}
    </span>
  );
}

function ActionButton({ label, status, onClick, colorClass }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold transition-all hover:shadow-sm ${
        status && status !== 'Pending'
          ? (STATUS_COLORS[status] || 'bg-slate-100 text-slate-600 border-slate-200')
          : `${colorClass} hover:opacity-90`
      }`}
    >
      <span>{label}</span>
      <span className="ml-1 opacity-60 text-xs">▾</span>
    </button>
  );
}

const formatHistoryDate = (value) => {
  if (!value) return new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
};

function PurchaseOrderHistoryModal({ open, onClose, po, entry }) {
  const events = useMemo(() => {
    if (!po) return [];
    const vendor = entry?.vendor || {};
    const warehouse = entry?.warehouse || {};
    const accounts = entry?.accounts || {};
    const createdBy = po.createdBy || 'admin@purchasemodule.com';
    const baseDate = po.poDate || po.createdAt;
    const rows = [
      { title: 'Purchase Order Created', status: po.status || 'Generated', date: baseDate, by: createdBy },
      { title: 'Purchase Order Approved', status: vendor.status || 'Pending', date: vendor.updatedAt || baseDate, by: vendor.approvedBy || createdBy },
    ];
    if (warehouse.receiptNote || warehouse.status) {
      rows.push({ title: 'Goods Receipt Updated', status: warehouse.status || 'Pending', date: warehouse.updatedAt || baseDate, by: warehouse.approvedBy || createdBy });
    }
    if (warehouse.invoiceNumber) {
      rows.push({ title: 'Purchase Invoice Updated', status: 'Invoice Added', date: warehouse.updatedAt || baseDate, by: warehouse.approvedBy || createdBy });
    }
    if (accounts.paymentSchedule?.some(s => s.paid)) {
      rows.push({ title: 'Payment Status Updated', status: computeAccountsStatus(accounts.paymentSchedule), date: accounts.paymentDate || baseDate, by: accounts.paymentBy || createdBy });
    }
    return rows;
  }, [po, entry]);

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-white" aria-describedby="purchase-history-desc">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <DialogTitle className="text-xl font-medium text-slate-600">Purchase Order History</DialogTitle>
          <button onClick={onClose} className="text-2xl leading-none text-slate-500 hover:text-slate-800">×</button>
        </div>
        <p id="purchase-history-desc" className="sr-only">Purchase order status history timeline</p>
        <div className="px-6 pt-4 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">PO No:</span> {po?.poNumber || '-'}
          <span className="mx-3 text-slate-300">|</span>
          <span className="font-semibold text-slate-800">PO Date:</span> {po?.poDate || '-'}
        </div>
        <div className="px-6 py-5">
          <div className="relative pl-8">
            <div className="absolute left-2 top-0 bottom-0 w-px bg-slate-300" />
            {events.map((event, idx) => (
              <div key={idx} className="relative mb-5 last:mb-0">
                <div className="absolute -left-[34px] top-4 h-4 w-4 rounded-full bg-white border-2 border-cyan-500 flex items-center justify-center">
                  <div className="h-2 w-2 rounded-full bg-cyan-500" />
                </div>
                <div className="bg-slate-100 rounded-md shadow-sm px-4 py-3">
                  <div className="text-sm font-bold text-blue-600">{event.title}</div>
                  <div className="text-xs font-semibold text-slate-700 mt-1">Status: {event.status || 'Pending'}</div>
                  <div className="text-sm text-slate-500 mt-2">
                    → On {formatHistoryDate(event.date)} → by <strong>{event.by}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ApprovalHistoryModal({ open, onClose, po, entry }) {
  const rows = useMemo(() => {
    if (!po) return [];
    const vendor = entry?.vendor || {};
    const warehouse = entry?.warehouse || {};
    const accounts = entry?.accounts || {};
    const baseDate = po.poDate || po.createdAt;
    const createdBy = po.createdBy || 'Admin';
    const paymentStatus = computeAccountsStatus(accounts.paymentSchedule);

    return [
      {
        stage: 'PO Created',
        status: po.status || 'Generated',
        date: baseDate,
        by: createdBy,
        detail: po.poNumber || '-',
      },
      {
        stage: 'Vendor Approval',
        status: vendor.status || 'Pending',
        date: vendor.updatedAt || baseDate,
        by: vendor.approvedBy || '-',
        detail: vendor.remarks || 'Vendor acknowledgement status',
      },
      {
        stage: 'Warehouse Approval',
        status: warehouse.status || 'Pending',
        date: warehouse.updatedAt || baseDate,
        by: warehouse.approvedBy || '-',
        detail: warehouse.receiptNote || 'Receipt note pending',
      },
      {
        stage: 'Invoice Update',
        status: warehouse.invoiceNumber ? 'Complete' : 'Pending',
        date: warehouse.invoiceDate || warehouse.updatedAt || baseDate,
        by: warehouse.approvedBy || '-',
        detail: warehouse.invoiceNumber || 'Invoice number pending',
      },
      {
        stage: 'Payment Status',
        status: paymentStatus,
        date: accounts.paymentDate || baseDate,
        by: accounts.paymentBy || '-',
        detail: accounts.paymentMode || accounts.remarks || 'Payment pending',
      },
    ];
  }, [po, entry]);

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-white" aria-describedby="approval-history-desc">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <DialogTitle className="text-xl font-medium text-slate-600">Approved History</DialogTitle>
          <button onClick={onClose} className="text-2xl leading-none text-slate-500 hover:text-slate-800">Ã—</button>
        </div>
        <p id="approval-history-desc" className="sr-only">Purchase order approval history</p>
        <div className="px-6 pt-4 text-sm text-slate-600">
          <span className="font-semibold text-slate-800">PO No:</span> {po?.poNumber || '-'}
          <span className="mx-3 text-slate-300">|</span>
          <span className="font-semibold text-slate-800">PO Date:</span> {po?.poDate || '-'}
        </div>
        <div className="px-6 py-5">
          <div className="overflow-hidden border border-slate-200 rounded-md">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-blue-50 text-slate-700">
                  <th className="px-4 py-3 text-left text-xs font-bold border-b border-slate-200">Stage</th>
                  <th className="px-4 py-3 text-left text-xs font-bold border-b border-slate-200">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-bold border-b border-slate-200">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-bold border-b border-slate-200">Handled By</th>
                  <th className="px-4 py-3 text-left text-xs font-bold border-b border-slate-200">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={`${row.stage}-${idx}`} className="border-b border-slate-100 last:border-b-0">
                    <td className="px-4 py-3 font-semibold text-slate-700">{row.stage}</td>
                    <td className="px-4 py-3"><StatusChip status={row.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{formatHistoryDate(row.date)}</td>
                    <td className="px-4 py-3 text-slate-600">{row.by}</td>
                    <td className="px-4 py-3 text-slate-600">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ProductDetailsCell({ po }) {
  const items = po?.items || [];
  if (!items.length) return <span>—</span>;
  return (
    <div className="space-y-1 leading-5">
      {items.map((item, idx) => (
        <div key={idx}>
          {idx + 1}) {item.productName || item.brand || 'Product'}
          {item.modelNumber ? ` ${item.modelNumber}` : ''}
          {item.warranty ? ` with ${item.warranty} warranty` : ''}
          {item.quantity ? ` - (Qty:${item.quantity})` : ''}
        </div>
      ))}
    </div>
  );
}

function POQuickDetailsCell({ po, expanded, onToggle }) {
  return (
    <div className="space-y-2">
      <button onClick={onToggle} className="block text-blue-700 underline text-left font-semibold">
        PO
      </button>
      {expanded && (
        <div className="mt-2 rounded border border-slate-200 bg-white px-3 py-2 text-slate-700 space-y-1 shadow-sm">
          <div><span className="font-semibold">PO Number:</span> {po.poNumber || '-'}</div>
          <div><span className="font-semibold">PO Date:</span> {po.poDate || '-'}</div>
        </div>
      )}
    </div>
  );
}

function VendorModal({ open, onClose, entry, onSave }) {
  const [status, setStatus] = useState('Pending');

  useEffect(() => {
    if (open) {
      setStatus(entry?.status || 'Pending');
    }
  }, [open, entry]);

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm" aria-describedby="vendor-modal-desc">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Chivo, sans-serif' }}>Vendor Acknowledge Status</DialogTitle>
        </DialogHeader>
        <p id="vendor-modal-desc" className="sr-only">Update vendor status</p>
        <div className="space-y-5 pt-1">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Status</label>
            <div className="grid grid-cols-2 gap-2">
              {['Pending', 'Partial', 'Acknowledged', 'Completed'].map(s => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`py-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    status === s
                      ? STATUS_COLORS[s]
                      : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300 hover:text-slate-600'
                  }`}
                  data-testid={`vendor-status-${s.toLowerCase()}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => { onSave({ status }); onClose(); }}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
            data-testid="vendor-status-save"
          >
            Save
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function WarehouseModal({ open, onClose, entry, onSave }) {
  const [name, setName]     = useState('');
  const [status, setStatus] = useState('Pending');
  const [supplierName, setSupplierName] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');

  useEffect(() => {
    if (open) {
      setName(entry?.approvedBy || '');
      setStatus(entry?.status || 'Pending');
      setSupplierName(entry?.supplierName || '');
      setReceiptNote(entry?.receiptNote || '');
      setInvoiceNumber(entry?.invoiceNumber || '');
      setInvoiceDate(entry?.invoiceDate || '');
    }
  }, [open, entry]);

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm" aria-describedby="warehouse-modal-desc">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Chivo, sans-serif' }}>Warehouse Status</DialogTitle>
        </DialogHeader>
        <p id="warehouse-modal-desc" className="sr-only">Update warehouse receipt status</p>
        <div className="space-y-5 pt-1">
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Supplier Name</label>
              <input
                value={supplierName}
                onChange={e => setSupplierName(e.target.value)}
                placeholder="Supplier / vendor name"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Receipt Note</label>
              <input
                value={receiptNote}
                onChange={e => setReceiptNote(e.target.value)}
                placeholder="GRN / receipt note"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Invoice</label>
              <input
                value={invoiceNumber}
                onChange={e => setInvoiceNumber(e.target.value)}
                placeholder="Invoice number"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Invoice Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={e => setInvoiceDate(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Approved By</label>
            <select
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="">Select name…</option>
              {WAREHOUSE_TEAM.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Receipt Status</label>
            <div className="grid grid-cols-3 gap-2">
              {['Pending', 'Partial', 'Complete'].map(s => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`py-2.5 rounded-lg border text-xs font-semibold transition-all ${
                    status === s
                      ? STATUS_COLORS[s]
                      : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300 hover:text-slate-600'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => { onSave({ approvedBy: name, status, supplierName, receiptNote, invoiceNumber, invoiceDate }); onClose(); }}
            className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
          >
            Save
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AccountsModal({ open, onClose, entry, poTotal, po, vendorName, warehouseEntry, onSave }) {
  const [name, setName]     = useState('');
  const [splits, setSplits] = useState([]);
  const [paymentMode, setPaymentMode] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [todayReceivedAmount, setTodayReceivedAmount] = useState('');
  const [previousPaidAmount, setPreviousPaidAmount] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentDetails, setPaymentDetails] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [showOtherDetails, setShowOtherDetails] = useState(false);
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (open) {
      const defaultReference = `${vendorName || 'Vendor'} / ${warehouseEntry?.invoiceNumber || 'Invoice'} / ${po?.poNumber || 'PO'} /`;
      setName(entry?.paymentBy || '');
      setPaymentMode(entry?.paymentMode || '');
      setTransactionRef(entry?.transactionRef || '');
      setPaymentDate(entry?.paymentDate || '');
      setTodayReceivedAmount(entry?.todayPaidAmount || entry?.todayReceivedAmount || '');
      setPreviousPaidAmount(entry?.previousPaidAmount ?? (entry?.totalPaidAmount ? Math.max(0, Number(entry.totalPaidAmount) - Number(entry?.todayPaidAmount || entry?.todayReceivedAmount || 0)) : ''));
      setPaymentReference(entry?.paymentReference || entry?.customerRef || defaultReference);
      setPaymentDetails(entry?.paymentDetails || entry?.paymentMode || '');
      setInvoiceDate(entry?.invoiceDate || warehouseEntry?.invoiceDate || '');
      setShowOtherDetails(false);
      setRemarks(entry?.remarks || '');
      const existing = entry?.paymentSchedule;
      setSplits(
        existing && existing.length > 0
          ? existing.map(s => ({ ...s }))
          : [
              { label: 'Advance', amount: '', dueDate: '', paid: false, paidAt: '' },
              { label: 'Slot 1',  amount: '', dueDate: '', paid: false, paidAt: '' },
            ]
      );
    }
  }, [open, entry, vendorName, warehouseEntry, po]);

  const total      = parseFloat(poTotal || 0);
  const splitTotal = splits.reduce((s, sp) => s + parseFloat(sp.amount || 0), 0);
  const isValid    = total === 0 || Math.abs(splitTotal - total) < 0.01;
  const acctStatus = computeAccountsStatus(splits);

  const update = (idx, field, val) =>
    setSplits(prev => prev.map((s, i) => i === idx ? { ...s, [field]: val } : s));

  const markPaid = (idx) => {
    const now = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
    setSplits(prev => prev.map((s, i) => {
      if (i !== idx) return s;
      const nowPaid = !s.paid;
      return { ...s, paid: nowPaid, paidAt: nowPaid ? now : '' };
    }));
  };

  const addSplit = () =>
    setSplits(prev => [...prev, { label: `Slot ${prev.length}`, amount: '', dueDate: '', paid: false, paidAt: '' }]);

  const removeSplit = (idx) => {
    if (splits.length > 1) setSplits(prev => prev.filter((_, i) => i !== idx));
  };

  const previousPaid = Number(previousPaidAmount || 0);
  const todayAmount = Number(todayReceivedAmount || 0);
  const totalPaidAmount = previousPaid + todayAmount;
  const balanceAmount = Math.max(0, total - totalPaidAmount);

  const saveNewPayment = () => {
    const now = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
    const paymentSchedule = [
      ...(previousPaid > 0 ? [{
        label: 'Previous Payment',
        amount: String(previousPaid),
        dueDate: paymentDate || new Date().toISOString().split('T')[0],
        paid: true,
        paidAt: entry?.previousPaidAt || now
      }] : []),
      ...(todayAmount > 0 ? [{
        label: 'Today Payment',
        amount: String(todayAmount),
        dueDate: paymentDate || new Date().toISOString().split('T')[0],
        paid: true,
        paidAt: now,
        narration: paymentDetails
      }] : [])
    ];

    onSave({
      paymentBy: name,
      paymentReference,
      todayReceivedAmount,
      todayPaidAmount: todayReceivedAmount,
      previousPaidAmount,
      totalPaidAmount,
      balancePayable: balanceAmount,
      paymentDetails,
      paymentMode: paymentMode || paymentDetails,
      transactionRef,
      paymentDate,
      invoiceDate,
      remarks,
      paymentSchedule
    });
    onClose();
  };

  const previewRow = (label, value, valueClass = '') => (
    <tr>
      <td className="border border-blue-300 px-2 py-2 text-xs font-bold text-slate-700 w-2/5">{label}</td>
      <td className={`border border-blue-300 px-2 py-2 text-xs text-right ${valueClass}`}>{value}</td>
    </tr>
  );

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto bg-[#f3f3f3]" aria-describedby="accounts-modal-desc">
        <DialogHeader>
          <DialogTitle className="text-center text-2xl font-bold text-slate-600">Add New Payment</DialogTitle>
        </DialogHeader>
        <p id="accounts-modal-desc" className="sr-only">Add payment and preview invoice balance</p>

        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-10 px-4 pb-4">
          <div className="bg-white shadow-lg px-4 py-5">
            <div className="space-y-4">
              <fieldset className="border border-slate-300 rounded px-3 pb-2">
                <legend className="px-1 text-xs text-blue-600">Vendor / Invoice No / Purchase Order No *</legend>
                <input
                  value={paymentReference}
                  onChange={e => setPaymentReference(e.target.value)}
                  className="w-full text-xs text-slate-700 outline-none"
                />
              </fieldset>

              <fieldset className="border border-slate-300 rounded px-3 py-2">
                <legend className="px-1 text-xs text-blue-600">Previous Paid Amount</legend>
                <input
                  type="number"
                  value={previousPaidAmount}
                  onChange={e => setPreviousPaidAmount(e.target.value)}
                  className="w-full text-xs text-slate-700 outline-none"
                />
              </fieldset>

              <fieldset className="border border-slate-300 rounded px-3 py-2">
                <legend className="px-1 text-xs text-blue-600">Today Paid Amount *</legend>
                <input
                  type="number"
                  value={todayReceivedAmount}
                  onChange={e => setTodayReceivedAmount(e.target.value)}
                  className="w-full text-xs text-slate-700 outline-none"
                />
              </fieldset>

              <fieldset className="border border-slate-300 rounded px-3 py-2">
                <legend className="px-1 text-xs text-blue-600">Payment Details (Cash, Cheque, DD, NEFT, UPI, NetBanking, Card) *</legend>
                <select
                  value={paymentDetails}
                  onChange={e => {
                    setPaymentDetails(e.target.value);
                    setPaymentMode(e.target.value);
                  }}
                  className="w-full text-xs text-slate-700 outline-none"
                >
                  <option value="">Select payment mode</option>
                  {['Cash', 'Cheque', 'DD', 'NEFT', 'UPI', 'NetBanking', 'Card', 'RTGS'].map(mode => (
                    <option key={mode} value={mode}>{mode}</option>
                  ))}
                </select>
              </fieldset>

              <fieldset className="border border-slate-300 rounded px-3 py-2">
                <legend className="px-1 text-xs text-blue-600">Remarks</legend>
                <textarea
                  value={remarks}
                  onChange={e => setRemarks(e.target.value)}
                  rows={4}
                  className="w-full text-xs text-slate-700 outline-none resize-none"
                />
              </fieldset>

              <div className="border border-slate-200 p-3">
                <button
                  type="button"
                  onClick={() => setShowOtherDetails(open => !open)}
                  className="w-full h-8 bg-blue-600 text-white text-sm font-medium"
                >
                  Other Details
                </button>
                {showOtherDetails && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                    <fieldset className="border border-slate-300 rounded px-3 py-2">
                      <legend className="px-1 text-xs text-blue-600">Payment Date</legend>
                      <input
                        type="date"
                        value={paymentDate}
                        onChange={e => setPaymentDate(e.target.value)}
                        className="w-full text-xs text-slate-700 outline-none"
                      />
                    </fieldset>
                    <fieldset className="border border-slate-300 rounded px-3 py-2">
                      <legend className="px-1 text-xs text-blue-600">Invoice Date</legend>
                      <input
                        type="date"
                        value={invoiceDate}
                        onChange={e => setInvoiceDate(e.target.value)}
                        className="w-full text-xs text-slate-700 outline-none"
                      />
                    </fieldset>
                    <fieldset className="border border-slate-300 rounded px-3 py-2 md:col-span-2">
                      <legend className="px-1 text-xs text-blue-600">Transaction Reference</legend>
                      <input
                        value={transactionRef}
                        onChange={e => setTransactionRef(e.target.value)}
                        className="w-full text-xs text-slate-700 outline-none"
                      />
                    </fieldset>
                  </div>
                )}
              </div>

              <div className="text-right">
                <button onClick={saveNewPayment} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
                  Submit
                </button>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-center text-lg text-blue-600 mb-5">Payment Preview</h3>
            <table className="w-full border-collapse bg-white mb-8">
              <thead>
                <tr><th colSpan="2" className="border border-blue-500 bg-blue-100 py-2 text-sm text-blue-700">Vendor Details</th></tr>
              </thead>
              <tbody>
                {previewRow('Vendor Name', vendorName || '-', 'text-left')}
                {previewRow('PO Number [Date]', `${po?.poNumber || '-'} [${po?.poDate || '-'}]`, 'text-left')}
                {previewRow('Purchase Order Date', po?.poDate || '-', 'text-left')}
                {previewRow('Invoice Number [Date]', `${warehouseEntry?.invoiceNumber || '-'} [${invoiceDate || '-'}]`, 'text-left')}
                {previewRow('Invoice Details', 'View Invoice', 'text-left text-blue-600')}
              </tbody>
            </table>

            <table className="w-full border-collapse bg-white">
              <thead>
                <tr><th colSpan="2" className="border border-blue-500 bg-blue-100 py-2 text-sm text-blue-700">Payment Details</th></tr>
              </thead>
              <tbody>
                {previewRow('Invoice Amount (Rs.)', total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), 'font-bold text-green-700')}
                {previewRow('Previous Paid Amount (Rs.)', previousPaid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), 'font-bold text-blue-700 underline')}
                {previewRow('Total Paid Amount (Rs.)', totalPaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), 'font-bold text-blue-700')}
                {previewRow('Balance Payable (Rs.)', balanceAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), 'font-bold text-red-600')}
                {previewRow('Today Paid Amount (Rs.)', todayAmount ? todayAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '')}
                {previewRow('Payment Details', paymentDetails || '', 'text-left')}
                {previewRow('Remarks', remarks || '', 'text-left')}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" aria-describedby="accounts-modal-desc">
        <DialogHeader>
          <DialogTitle style={{ fontFamily: 'Chivo, sans-serif' }}>Payment Status</DialogTitle>
        </DialogHeader>
        <p id="accounts-modal-desc" className="sr-only">Manage payment splits and status</p>
        <div className="space-y-5 pt-1">

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Payment By</label>
            <select
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-400"
            >
              <option value="">Select name…</option>
              {ACCOUNTS_TEAM.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={e => setPaymentMode(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-400"
              >
                <option value="">Select mode</option>
                {['NEFT', 'RTGS', 'UPI', 'Cheque', 'Cash', 'Credit'].map(mode => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Payment Date</label>
              <input
                type="date"
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Transaction Ref</label>
              <input
                value={transactionRef}
                onChange={e => setTransactionRef(e.target.value)}
                placeholder="UTR / cheque / ref no."
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">Remarks</label>
              <input
                value={remarks}
                onChange={e => setRemarks(e.target.value)}
                placeholder="Payment remarks"
                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
          </div>

          {total > 0 && (
            <div className="flex items-center justify-between bg-purple-50 rounded-xl px-4 py-3 border border-purple-100">
              <span className="text-sm font-semibold text-purple-800">PO Total Amount</span>
              <span className="text-base font-bold text-purple-900">
                ₹{total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Payment Splits</label>
              <button
                onClick={addSplit}
                className="flex items-center gap-1 text-xs text-purple-600 font-semibold hover:text-purple-800 transition-colors"
              >
                <Plus size={12} weight="bold" /> Add Split
              </button>
            </div>
            <div className="space-y-3">
              {splits.map((split, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    split.paid ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <input
                      value={split.label}
                      onChange={e => update(idx, 'label', e.target.value)}
                      className="text-sm font-bold bg-transparent text-slate-700 border-b border-dashed border-slate-300 focus:outline-none focus:border-purple-400 w-24"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => markPaid(idx)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                          split.paid
                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-emerald-400 hover:text-emerald-600'
                        }`}
                      >
                        {split.paid ? '✓ Paid' : 'Mark Paid'}
                      </button>
                      {splits.length > 1 && (
                        <button
                          onClick={() => removeSplit(idx)}
                          className="text-slate-300 hover:text-red-400 transition-colors"
                        >
                          <Trash size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-slate-400 block mb-0.5">Amount (₹)</label>
                      <div className="flex items-center gap-1 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white focus-within:ring-1 focus-within:ring-purple-300">
                        <span className="text-xs text-slate-400">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={split.amount}
                          onChange={e => update(idx, 'amount', e.target.value)}
                          placeholder="0.00"
                          className="flex-1 text-xs text-slate-700 bg-transparent outline-none min-w-0"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-0.5">Due Date</label>
                      <input
                        type="date"
                        value={split.dueDate}
                        onChange={e => update(idx, 'dueDate', e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-purple-300"
                      />
                    </div>
                  </div>

                  {split.paid && split.paidAt && (
                    <p className="text-xs text-emerald-600 font-medium mt-2">
                      ✓ Paid on {split.paidAt}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {total > 0 && (
              <div className={`mt-2 flex items-center justify-between text-xs px-3 py-2 rounded-lg ${
                isValid ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
              }`}>
                <span>Split total: ₹{splitTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                {!isValid && <span className="font-semibold">Must equal ₹{total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>}
                {isValid && splitTotal > 0 && <span className="font-semibold">✓ Balanced</span>}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between bg-slate-50 rounded-lg px-4 py-2.5 border border-slate-100">
            <span className="text-xs font-semibold text-slate-500">Overall Payment Status</span>
            <StatusChip status={acctStatus} />
          </div>

          <button
            onClick={() => { onSave({ paymentBy: name, paymentMode, transactionRef, paymentDate, remarks, paymentSchedule: splits }); onClose(); }}
            className="w-full py-2.5 rounded-lg bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700 transition-colors"
          >
            Save Payment Status
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const PurchaseTracker = () => {
  const { data, updateTrackerEntry } = useERP();
  const [searchParams] = useSearchParams();
  const statusFromUrl = searchParams.get('status');
  const getValidView = (status) => TRACKER_VIEWS.some(tab => tab.key === status) ? status : 'completed_order';
  const [activeView, setActiveView] = useState(() => getValidView(statusFromUrl));
  const [viewPO, setViewPO]         = useState(null);
  const [expandedPOId, setExpandedPOId] = useState(null);
  const [historyPO, setHistoryPO]   = useState(null);
  const [approvalHistoryPO, setApprovalHistoryPO] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [vendorModal,    setVendorModal]    = useState({ open: false, poId: null });
  const [warehouseModal, setWarehouseModal] = useState({ open: false, poId: null });
  const [accountsModal,  setAccountsModal]  = useState({ open: false, poId: null });

  useEffect(() => {
    setActiveView(getValidView(statusFromUrl));
    setViewPO(null);
    setExpandedPOId(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFromUrl]);

  const trackedPOs = useMemo(() =>
    (data.purchaseOrders || []).filter(po =>
      ['Generated', 'Sent', 'Partially Received', 'Completed', 'Cancelled', 'Canceled'].includes(po.status)
    ),
    [data.purchaseOrders]
  );

  const getEntry  = (poId)   => data.trackerEntries?.[poId] || {};
  const getVendorName = (po) => (data.vendors || []).find(v => v.id === po.vendorId)?.name || po.vendorId || '—';

  const getProductSummary = (po) => {
    const items = po.items || [];
    if (!items.length) return { name: '—', detail: '' };
    const first = items[0];
    return {
      name:   first.productName || first.brand || '—',
      detail: items.length > 1 ? `+${items.length - 1} more item(s)` : `Qty: ${first.quantity}`
    };
  };

  const poRows = useMemo(() =>
    trackedPOs.map(po => {
      const entry     = getEntry(po.id);
      const vendor    = entry.vendor    || {};
      const warehouse = entry.warehouse || {};
      const accounts  = entry.accounts  || {};
      const acctStatus = computeAccountsStatus(accounts.paymentSchedule);
      const overall    = computeOverallStatus(vendor.status, warehouse.status, acctStatus);
      return { po, vendor, warehouse, accounts, acctStatus, overall };
    }),
    [trackedPOs, data.trackerEntries]
  );

  const filteredRows = useMemo(() => {
    let rows = poRows.filter(r => {
      const poStatus = r.po.status || '';
      if (activeView === 'cancelled_order') return ['Cancelled', 'Canceled'].includes(poStatus);
      if (activeView === 'payment_complete') return r.acctStatus === 'Complete';
      if (activeView === 'pending_payment') return r.acctStatus !== 'Complete' && !['Cancelled', 'Canceled'].includes(poStatus);
      return r.overall === 'Complete' || poStatus === 'Completed';
    });
    const q = searchTerm.trim().toLowerCase();
    if (q) {
      rows = rows.filter(({ po }) => {
        const vendorName = getVendorName(po).toLowerCase();
        const productNames = (po.items || [])
          .map(i => `${i.productName || ''} ${i.brand || ''} ${i.modelNumber || ''}`)
          .join(' ')
          .toLowerCase();
        const haystack = [
          po.poNumber || '',
          po.poDate || '',
          po.createdBy || '',
          po.status || '',
          String(po.totalAmount || ''),
          vendorName,
          productNames,
        ].join(' ').toLowerCase();
        return haystack.includes(q);
      });
    }
    return rows;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poRows, activeView, searchTerm, data.vendors]);

  const viewCounts = useMemo(() => {
    const c = { completed_order: 0, cancelled_order: 0, payment_complete: 0, pending_payment: 0 };
    poRows.forEach(r => {
      const poStatus = r.po.status || '';
      if (['Cancelled', 'Canceled'].includes(poStatus)) c.cancelled_order++;
      if (r.acctStatus === 'Complete') c.payment_complete++;
      if (r.acctStatus !== 'Complete' && !['Cancelled', 'Canceled'].includes(poStatus)) c.pending_payment++;
      if (r.overall === 'Complete' || poStatus === 'Completed') c.completed_order++;
    });
    return c;
  }, [poRows]);

  const summary = useMemo(() => {
    const completedRows = poRows.filter(r => r.overall === 'Complete' || r.po.status === 'Completed');
    const paymentCompleteRows = poRows.filter(r => r.acctStatus === 'Complete');
    const pendingPaymentRows = poRows.filter(r => r.acctStatus !== 'Complete' && !['Cancelled', 'Canceled'].includes(r.po.status || ''));
    return {
      completedCount: completedRows.length,
      completedValue: completedRows.reduce((sum, r) => sum + Number(r.po.totalAmount || 0), 0),
      paymentCompleteCount: paymentCompleteRows.length,
      pendingPaymentValue: pendingPaymentRows.reduce((sum, r) => sum + Number(r.po.totalAmount || 0), 0)
    };
  }, [poRows]);

  const saveSection = (poId, section, updates) =>
    updateTrackerEntry(poId, section, updates);

  const activeVendorEntry    = vendorModal.poId    ? getEntry(vendorModal.poId).vendor    : null;
  const activeWarehouseEntry = warehouseModal.poId ? getEntry(warehouseModal.poId).warehouse : null;
  const activeAccountsEntry  = accountsModal.poId  ? getEntry(accountsModal.poId).accounts  : null;
  const activeAccountsPO     = accountsModal.poId  ? trackedPOs.find(p => p.id === accountsModal.poId) : null;
  const activeAccountsWarehouseEntry = accountsModal.poId ? getEntry(accountsModal.poId).warehouse : null;
  const historyEntry = historyPO ? getEntry(historyPO.id) : null;
  const approvalHistoryEntry = approvalHistoryPO ? getEntry(approvalHistoryPO.id) : null;

  if (viewPO) {
    const vendorObj = (data.vendors || []).find(v => v.id === viewPO.vendorId);
    const billingLocation = (data.companyLocations || []).find(l => l.id === viewPO.billingLocationId);
    const shippingLocation = (data.companyLocations || []).find(l => l.id === viewPO.shippingLocationId);
    return (
      <div className="p-6" style={{ background: '#F1F5F9', minHeight: '100%' }}>
        <button
          onClick={() => setViewPO(null)}
          className="mb-5 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 font-semibold"
        >
          ← Back to Purchase Tracker
        </button>
        {vendorObj && billingLocation && shippingLocation ? (
          <PODetailView
            po={viewPO}
            vendor={vendorObj}
            billingLocation={billingLocation}
            shippingLocation={shippingLocation}
          />
        ) : (
          <div className="bg-white rounded-xl border border-slate-100 p-8 text-center text-sm text-slate-500">
            Unable to load full PO details — missing vendor or location data.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ background: '#F1F5F9' }}>
      <div className="bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Purchase Tracker
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Completed orders, cancellations and payment status in one JRC-style tracker
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-8 py-5">
        <div className="mb-5">
          <div className="flex gap-1.5 flex-wrap mb-4">
            {TRACKER_VIEWS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeView === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveView(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-md border text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={15} weight="bold" />
                  {tab.label}
                  <span className={`text-xs px-1.5 py-0.5 rounded font-semibold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {viewCounts[tab.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <h2 className="text-center text-2xl font-bold text-slate-600 mb-4" style={{ fontFamily: 'Chivo, sans-serif' }}>
            {TRACKER_VIEWS.find(v => v.key === activeView)?.label || 'Completed Order'}
          </h2>

          <div className="bg-white border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0 rounded overflow-hidden border border-blue-700">
                <div className="bg-blue-600 text-white px-7 py-4 min-w-[210px]">
                  <div className="text-sm font-medium">Completed Orders</div>
                  <div className="text-2xl font-bold mt-1">{summary.completedCount}</div>
                </div>
                <div className="bg-blue-600 text-white px-7 py-4 min-w-[230px] border-l border-blue-300">
                  <div className="text-sm font-medium">Total Completed PO Value</div>
                  <div className="text-2xl font-bold mt-1">₹{summary.completedValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                </div>
                <div className="bg-white px-7 py-4 min-w-[190px] border-l border-slate-200">
                  <div className="text-sm font-medium text-slate-500">Payment Complete</div>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">{summary.paymentCompleteCount}</div>
                </div>
                <div className="bg-white px-7 py-4 min-w-[220px] border-l border-slate-200">
                  <div className="text-sm font-medium text-slate-500">Pending Payment Value</div>
                  <div className="text-2xl font-bold text-amber-600 mt-1">₹{summary.pendingPaymentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 ml-auto">
                {searchOpen && (
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded px-3 py-2 shadow-sm">
                    <MagnifyingGlass size={14} className="text-slate-400" />
                    <input
                      autoFocus
                      type="text"
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      placeholder="PO No, Vendor, Product..."
                      className="text-sm text-slate-700 outline-none bg-transparent w-56"
                      data-testid="tracker-search-input"
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm('')}
                        className="text-slate-300 hover:text-slate-500"
                        aria-label="Clear search"
                      >
                        <X size={12} weight="bold" />
                      </button>
                    )}
                  </div>
                )}
                <button
                  onClick={() => {
                    if (searchOpen) { setSearchOpen(false); setSearchTerm(''); }
                    else setSearchOpen(true);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded border text-sm font-semibold transition-all ${
                    searchOpen
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                  data-testid="tracker-search-button"
                >
                  <MagnifyingGlass size={14} weight="bold" />
                  {searchOpen ? 'Close' : 'Search'}
                </button>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 flex-wrap text-xs">
              <span className="text-slate-600">Show</span>
              <select className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-700">
                <option>10</option>
                <option>25</option>
                <option>50</option>
              </select>
              <span className="text-slate-600">entries</span>
              <span className="ml-3 text-slate-600">Search:</span>
              <input
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="h-8 w-52 border border-slate-300 rounded px-2 outline-none focus:ring-1 focus:ring-blue-500"
              />
              {['Export to PDF', 'Export to Excel', 'Send to Mail'].map(label => (
                <button key={label} className="h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {trackedPOs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-100 p-16 text-center">
            <div className="text-5xl mb-4">📋</div>
            <h3 className="text-lg font-semibold text-slate-700 mb-2">No POs to track yet</h3>
            <p className="text-sm text-slate-400">POs appear here once they are generated from Purchase Orders.</p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-100 p-12 text-center">
            <p className="text-slate-400 text-sm">No POs match this filter.</p>
          </div>
        ) : activeView === 'pending_payment' ? (
          <div className="bg-white border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-200 bg-[#f3f3f3]">
              <h3 className="text-base font-bold text-slate-700">Pending Payment</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#d9d9d9] border-b border-white">
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">S.No</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">Created By</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">PO Details</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">View</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">Supplier Name</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">Product Details</th>
                    <th className="py-3 px-3 text-right text-xs font-bold text-slate-700 border-r border-white">Value</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">Invoice</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white">Warehouse</th>
                    <th className="py-3 px-3 text-right text-xs font-bold text-slate-700 border-r border-white">Paid</th>
                    <th className="py-3 px-3 text-right text-xs font-bold text-slate-700 border-r border-white">To be Paid</th>
                    <th className="py-3 px-3 text-center text-xs font-bold text-slate-700">Payment Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(({ po, warehouse, accounts, acctStatus, overall }, idx) => {
                    const paidAmount = accounts.paymentSchedule?.filter(s => s.paid).reduce((sum, s) => sum + Number(s.amount || 0), 0) || 0;
                    const pendingAmount = Math.max(0, Number(po.totalAmount || 0) - paidAmount);
                    const vendorName = warehouse.supplierName || getVendorName(po);
                    return (
                      <tr key={`pending-payment-${po.id}`} className="bg-[#d7d7d7] border-b border-white align-top">
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">{idx + 1}</td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <div className="font-semibold">{po.createdBy || 'Admin'}</div>
                          <div>{po.poDate || '—'}</div>
                        </td>
                        <td className="py-3 px-3 text-xs border-r border-white">
                          <POQuickDetailsCell
                            po={po}
                            overall={overall}
                            expanded={expandedPOId === po.id}
                            onToggle={() => setExpandedPOId(current => current === po.id ? null : po.id)}
                          />
                          <div className="text-slate-700">{po.poNumber || '—'}</div>
                        </td>
                        <td className="py-3 px-3 text-xs border-r border-white">
                          <button onClick={() => setHistoryPO(po)} className="block text-blue-700 underline text-left">View History</button>
                          <button onClick={() => setApprovalHistoryPO(po)} className="mt-2 block text-blue-700 underline text-left">Approved History</button>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">{vendorName}</td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white min-w-[150px]">
                          <ProductDetailsCell po={po} />
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 text-right border-r border-white">
                          ₹{Number(po.totalAmount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">{warehouse.invoiceNumber || '—'}</td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <button onClick={() => setWarehouseModal({ open: true, poId: po.id })} className="text-blue-700 underline font-semibold">
                            {warehouse.status || 'Pending'}
                          </button>
                          {warehouse.approvedBy && <div className="mt-1">{warehouse.approvedBy}</div>}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 text-right border-r border-white">₹{paidAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-xs text-slate-700 text-right border-r border-white">₹{pendingAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                        <td className="py-3 px-3 text-xs text-center">
                          <button
                            onClick={() => setAccountsModal({ open: true, poId: po.id })}
                            className="font-bold text-red-600 hover:underline"
                          >
                            {acctStatus === 'Complete' ? 'Complete' : 'Pending'}
                          </button>
                          {accounts.paymentMode && <div className="mt-1 text-slate-600">{accounts.paymentMode}</div>}
                          {accounts.transactionRef && <div className="text-slate-600">{accounts.transactionRef}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#d9d9d9] border-b border-white">
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white w-14">S.No</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[105px]">Created By</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[150px]">PO Details</th>
                    <th className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[95px]">View</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[160px]">Supplier Name</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[150px]">Product Details</th>
                    <th className="py-2 px-3 text-right text-xs font-bold text-slate-700 border-r border-white min-w-[115px]">Value</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[145px]">Receipt Note</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[145px]">Invoice</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[130px]">Warehouse</th>
                    <th className="py-3 px-3 text-center text-xs font-bold text-slate-700 min-w-[220px]">Payment Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(({ po, vendor, warehouse, accounts, acctStatus, overall }, idx) => {
                    const paidAmount = accounts.paymentSchedule?.filter(s => s.paid).reduce((sum, s) => sum + Number(s.amount || 0), 0) || 0;
                    const pendingAmount = Math.max(0, Number(po.totalAmount || 0) - paidAmount);
                    const vendorName = getVendorName(po);
                    return (
                      <tr key={`jrc-${po.id}`} className="bg-[#d7d7d7] border-b border-white align-top">
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">{idx + 1}</td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <div className="font-semibold">{po.createdBy || 'Admin'}</div>
                          <div>{po.poDate || '—'}</div>
                        </td>
                        <td className="py-3 px-3 text-xs border-r border-white">
                          <POQuickDetailsCell
                            po={po}
                            overall={overall}
                            expanded={expandedPOId === po.id}
                            onToggle={() => setExpandedPOId(current => current === po.id ? null : po.id)}
                          />
                          <div className="mt-2 text-slate-700">{po.poNumber || '—'}</div>
                          <div className="mt-2"><StatusChip status={overall} /></div>
                        </td>
                        <td className="py-3 px-3 text-xs border-r border-white">
                          <button onClick={() => setHistoryPO(po)} className="block text-blue-700 underline text-left">View History</button>
                          <button onClick={() => setApprovalHistoryPO(po)} className="mt-2 block text-blue-700 underline text-left">Approved History</button>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <button onClick={() => setWarehouseModal({ open: true, poId: po.id })} className="text-blue-700 underline font-semibold">
                            {warehouse.supplierName || vendorName}
                          </button>
                          <div className="mt-1">{vendor.status || 'Pending'} vendor</div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white min-w-[150px]">
                          <ProductDetailsCell po={po} />
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 text-right border-r border-white">
                          ₹{Number(po.totalAmount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <button onClick={() => setWarehouseModal({ open: true, poId: po.id })} className="text-blue-700 underline font-semibold">
                            {warehouse.receiptNote || 'Add Receipt Note'}
                          </button>
                          <div className="mt-2"><StatusChip status={warehouse.status || 'Pending'} /></div>
                          {warehouse.approvedBy && <div className="mt-1">{warehouse.approvedBy}</div>}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <button onClick={() => setWarehouseModal({ open: true, poId: po.id })} className="text-blue-700 underline font-semibold">
                            {warehouse.invoiceNumber || 'Add Invoice'}
                          </button>
                          <div className="mt-2">₹{Number(po.totalAmount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 border-r border-white">
                          <button onClick={() => setWarehouseModal({ open: true, poId: po.id })} className="text-blue-700 underline font-semibold">
                            {warehouse.status || 'Pending'}
                          </button>
                          {warehouse.approvedBy && <div className="mt-1">{warehouse.approvedBy}</div>}
                        </td>
                        <td className="py-3 px-3 text-xs text-center text-slate-700">
                          <button onClick={() => setAccountsModal({ open: true, poId: po.id })} className="font-bold text-red-600 hover:underline">
                            {acctStatus === 'Complete' ? 'Complete' : 'Pending'}
                          </button>
                          <div className="mt-1 text-left"><strong>Paid:</strong> ₹{paidAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                          <div className="text-left"><strong>To be Paid:</strong> ₹{pendingAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
                          {accounts.paymentMode && <div className="text-left"><strong>Mode:</strong> {accounts.paymentMode}</div>}
                          {accounts.transactionRef && <div className="text-left"><strong>Ref:</strong> {accounts.transactionRef}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="hidden">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-[#d9d9d9] border-b border-white">
                    <th rowSpan="2" className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white w-14">S.No</th>
                    <th rowSpan="2" className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[100px]">Created By</th>
                    <th rowSpan="2" className="py-3 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[150px]">PO Details</th>
                    <th colSpan="3" className="py-2 px-3 text-center text-xs font-bold text-slate-700 border-r border-white">Warehouse</th>
                    <th rowSpan="2" className="py-3 px-3 text-center text-xs font-bold text-slate-700 min-w-[210px]">Payment Status</th>
                  </tr>
                  <tr className="bg-[#d9d9d9] border-b border-white">
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[150px]">Supplier Name</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[140px]">Receipt Note</th>
                    <th className="py-2 px-3 text-left text-xs font-bold text-slate-700 border-r border-white min-w-[130px]">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map(({ po, vendor, warehouse, accounts, acctStatus, overall }, idx) => {
                    const { name: prodName, detail: prodDetail } = getProductSummary(po);
                    const vendorName = getVendorName(po);

                    return (
                      <tr
                        key={po.id}
                        style={{
                          background: idx % 2 === 0 ? '#fff' : '#FAFBFD',
                          borderBottom: '1px solid #F1F5F9'
                        }}
                      >
                        <td className="py-4 px-4 text-center">
                          <span className="text-xs font-bold text-slate-400">{idx + 1}</span>
                        </td>

                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {(po.createdBy || 'A')[0].toUpperCase()}
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                                {po.createdBy || 'Admin'}
                              </div>
                              <div className="text-xs text-slate-400">{po.poDate || '—'}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <div className="text-xs font-semibold text-slate-800">{prodName}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{prodDetail}</div>
                          <div className="text-xs text-blue-500 mt-0.5 font-medium">{vendorName}</div>
                          {po.totalAmount > 0 && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              ₹{Number(po.totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4">
                          <button
                            onClick={() => setViewPO(po)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors mb-2"
                          >
                            <Eye size={12} />
                            View PO
                          </button>
                          <div className="text-xs font-medium text-slate-600">{po.poNumber || '—'}</div>
                          <div className="mt-2">
                            <StatusChip status={overall} />
                          </div>
                        </td>

                        {/* VENDOR */}
                        <td className="py-4 px-4 bg-blue-50/30 border-l border-blue-100 text-center">
                          <ActionButton
                            label={vendor.status || 'Pending'}
                            status={vendor.status}
                            onClick={() => setVendorModal({ open: true, poId: po.id })}
                            colorClass="bg-blue-50 text-blue-600 border-blue-200"
                          />
                          {vendor.approvedBy && (
                            <div className="text-xs text-slate-500 mt-1.5 text-center">{vendor.approvedBy}</div>
                          )}
                        </td>

                        {/* WAREHOUSE */}
                        <td className="py-4 px-4 bg-emerald-50/30 border-l border-emerald-100 text-center">
                          <ActionButton
                            label={warehouse.status || 'Pending'}
                            status={warehouse.status}
                            onClick={() => setWarehouseModal({ open: true, poId: po.id })}
                            colorClass="bg-emerald-50 text-emerald-600 border-emerald-200"
                          />
                          {warehouse.approvedBy && (
                            <div className="text-xs text-slate-500 mt-1.5 text-center">{warehouse.approvedBy}</div>
                          )}
                        </td>

                        {/* ACCOUNTS */}
                        <td className="py-4 px-4 bg-purple-50/30 border-l border-purple-100 text-center">
                          <ActionButton
                            label={acctStatus}
                            status={acctStatus}
                            onClick={() => setAccountsModal({ open: true, poId: po.id })}
                            colorClass="bg-purple-50 text-purple-600 border-purple-200"
                          />
                          {accounts.paymentBy && (
                            <div className="text-xs text-slate-500 mt-1.5 text-center">{accounts.paymentBy}</div>
                          )}
                          {accounts.paymentSchedule?.length > 0 && (
                            <div className="text-xs text-purple-500 mt-1 text-center">
                              {accounts.paymentSchedule.filter(s => s.paid).length}/{accounts.paymentSchedule.length} paid
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <VendorModal
        open={vendorModal.open}
        onClose={() => setVendorModal({ open: false, poId: null })}
        entry={activeVendorEntry}
        onSave={(updates) => saveSection(vendorModal.poId, 'vendor', updates)}
      />
      <WarehouseModal
        open={warehouseModal.open}
        onClose={() => setWarehouseModal({ open: false, poId: null })}
        entry={activeWarehouseEntry}
        onSave={(updates) => saveSection(warehouseModal.poId, 'warehouse', updates)}
      />
      <AccountsModal
        open={accountsModal.open}
        onClose={() => setAccountsModal({ open: false, poId: null })}
        entry={activeAccountsEntry}
        poTotal={activeAccountsPO?.totalAmount}
        po={activeAccountsPO}
        vendorName={activeAccountsPO ? getVendorName(activeAccountsPO) : ''}
        warehouseEntry={activeAccountsWarehouseEntry}
        onSave={(updates) => saveSection(accountsModal.poId, 'accounts', updates)}
      />
      <PurchaseOrderHistoryModal
        open={!!historyPO}
        onClose={() => setHistoryPO(null)}
        po={historyPO}
        entry={historyEntry}
      />
      <ApprovalHistoryModal
        open={!!approvalHistoryPO}
        onClose={() => setApprovalHistoryPO(null)}
        po={approvalHistoryPO}
        entry={approvalHistoryEntry}
      />
    </div>
  );
};
