import React, { useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import {
  ClockClockwise, FileText, PaperPlaneTilt, CheckCircle,
  Warehouse, Wallet, CurrencyCircleDollar, Trophy, XCircle, User
} from '@phosphor-icons/react';
import { useERP, paymentTermsSummary } from '../context/ERPContext';

const fmtDateTime = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
};

const stageColors = {
  created:   { bg: '#EFF6FF', color: '#1D4ED8', dot: '#3B82F6' },
  sent:      { bg: '#EEF2FF', color: '#4338CA', dot: '#6366F1' },
  ack:       { bg: '#ECFDF5', color: '#047857', dot: '#10B981' },
  warehouse: { bg: '#FFFBEB', color: '#B45309', dot: '#D97706' },
  accounts:  { bg: '#F5F3FF', color: '#6D28D9', dot: '#8B5CF6' },
  payment:   { bg: '#ECFEFF', color: '#0E7490', dot: '#06B6D4' },
  done:      { bg: '#F0FDF4', color: '#15803D', dot: '#16A34A' },
  cancelled: { bg: '#FEF2F2', color: '#B91C1C', dot: '#DC2626' }
};

const buildEvents = (po, entry) => {
  const ev = [];
  if (!po) return ev;
  const v = entry?.vendor    || {};
  const w = entry?.warehouse || {};
  const a = entry?.accounts  || {};

  ev.push({
    key: 'created',
    icon: FileText,
    title: 'PO Created',
    date: po.createdAt || po.poDate,
    by: po.createdBy || 'Purchase Department',
    remarks: po.poNumber ? `PO No: ${po.poNumber}` : 'Draft PO created'
  });

  if (v.sentAt || v.status === 'Sent' || v.status === 'Acknowledged') {
    ev.push({
      key: 'sent',
      icon: PaperPlaneTilt,
      title: 'PO Sent to Vendor',
      date: v.sentAt || po.sentAt,
      by: v.sentBy || 'Purchase Department',
      remarks: v.sentTo ? `Sent to ${v.sentTo}` : 'Email dispatched to vendor'
    });
  }

  if (v.status === 'Acknowledged' || v.acknowledgedAt) {
    ev.push({
      key: 'ack',
      icon: CheckCircle,
      title: 'Vendor Acknowledged',
      date: v.acknowledgedAt || v.updatedAt,
      by: v.acknowledgedBy || 'Vendor',
      remarks: v.notes || 'Vendor confirmed receipt of PO'
    });
  }

  if (w.updatedAt || w.status) {
    ev.push({
      key: 'warehouse',
      icon: Warehouse,
      title: `Warehouse Updated${w.status ? ' — ' + w.status : ''}`,
      date: w.updatedAt,
      by: w.updatedBy || 'Warehouse Team',
      remarks: w.notes || (w.receivedQty ? `Received qty: ${w.receivedQty}` : '')
    });
  }

  if (a.updatedAt || (a.paymentSchedule && a.paymentSchedule.length > 0)) {
    ev.push({
      key: 'accounts',
      icon: Wallet,
      title: 'Accounts Updated',
      date: a.updatedAt,
      by: a.updatedBy || 'Accounts Team',
      remarks: a.paymentTermsSummary || (po.paymentTerms ? paymentTermsSummary(po.paymentTerms) : '')
    });
  }

  (a.paymentSchedule || []).filter(s => s.paid).forEach(s => {
    ev.push({
      key: 'payment',
      icon: CurrencyCircleDollar,
      title: `Payment: ${s.label}`,
      date: s.paidAt,
      by: 'Accounts Team',
      remarks: `₹${Number(s.amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${s.narration ? ' — ' + s.narration : ''}`
    });
  });

  if (po.status === 'Completed') {
    ev.push({
      key: 'done',
      icon: Trophy,
      title: 'PO Completed',
      date: po.completedAt,
      by: 'System',
      remarks: 'All items received and payments cleared'
    });
  }

  if (po.status === 'Cancelled') {
    ev.push({
      key: 'cancelled',
      icon: XCircle,
      title: 'PO Cancelled',
      date: po.cancelledAt,
      by: po.cancelledBy || 'Purchase Department',
      remarks: po.cancelReason || ''
    });
  }

  return ev.sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : 0;
    const db = b.date ? new Date(b.date).getTime() : 0;
    return da - db;
  });
};

export const POTrackingModal = ({ open, onOpenChange, po }) => {
  const { data } = useERP();
  const vendor = po ? (data.vendors || []).find(v => v.id === po.vendorId) : null;
  const events = useMemo(() => {
    const entry = po ? (data.trackerEntries?.[po.id] || {}) : {};
    return buildEvents(po, entry);
  }, [po, data.trackerEntries]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
            <ClockClockwise size={20} weight="bold" className="text-blue-600" />
            PO Tracking / History
          </DialogTitle>
        </DialogHeader>

        {/* Header summary */}
        <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-4 mb-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">PO Number</div>
            <div className="text-sm font-bold text-slate-900">{po?.poNumber || '—'}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Vendor</div>
            <div className="text-sm font-semibold text-slate-800">{vendor?.name || '—'}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Amount</div>
            <div className="text-sm font-bold text-slate-900">₹{Number(po?.totalAmount || 0).toLocaleString('en-IN')}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Status</div>
            <div className="text-sm font-semibold text-slate-800">{po?.status || '—'}</div>
          </div>
        </div>

        {/* Timeline */}
        <div className="relative pl-8 py-2">
          <div className="absolute left-3 top-2 bottom-2 w-px" style={{ background: '#E2E8F0' }} />
          {events.length === 0 && (
            <div className="text-sm text-slate-500 py-4">No tracking events yet.</div>
          )}
          {events.map((e, idx) => {
            const Icon = e.icon;
            const c = stageColors[e.key] || stageColors.created;
            return (
              <div key={idx} className="relative mb-5 last:mb-0" data-testid={`tracking-event-${e.key}-${idx}`}>
                <div
                  className="absolute -left-8 top-0 w-6 h-6 rounded-full flex items-center justify-center"
                  style={{ background: c.bg, border: `2px solid ${c.dot}` }}
                >
                  <Icon size={12} weight="bold" style={{ color: c.color }} />
                </div>
                <div
                  className="rounded-lg px-3 py-2.5 border"
                  style={{ background: '#FFFFFF', borderColor: '#E2E8F0' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{e.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        <User size={11} weight="bold" /> {e.by || '—'}
                      </div>
                      {e.remarks && (
                        <div className="text-xs text-slate-600 mt-1 break-words">{e.remarks}</div>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                      {fmtDateTime(e.date)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default POTrackingModal;
