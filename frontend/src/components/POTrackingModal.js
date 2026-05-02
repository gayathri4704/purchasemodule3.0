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
  created:   { bg: '#EAF3FB', color: '#1F5F99', dot: '#1F5F99' },
  sent:      { bg: '#EAF3FB', color: '#2563A7', dot: '#2F70B2' },
  ack:       { bg: '#E8F6F0', color: '#16815F', dot: '#16815F' },
  warehouse: { bg: '#FFF4D6', color: '#C27803', dot: '#C27803' },
  accounts:  { bg: '#EEF3F8', color: '#52677D', dot: '#5B6B86' },
  payment:   { bg: '#EAF3FB', color: '#2563A7', dot: '#2563A7' },
  done:      { bg: '#E8F6F0', color: '#16815F', dot: '#16815F' },
  cancelled: { bg: '#FDECEC', color: '#B42318', dot: '#B42318' }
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
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
            <ClockClockwise size={20} weight="bold" style={{ color: 'var(--erp-primary)' }} />
            PO Tracking / History
          </DialogTitle>
        </DialogHeader>

        {/* Header summary */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 border rounded-lg p-4 mb-2" style={{ background: '#F6F9FC', borderColor: 'var(--erp-border)' }}>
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
        <div className="relative pl-9 py-2">
          <div className="absolute left-3 top-3 bottom-3 w-px" style={{ background: '#DDE6EF' }} />
          {events.length === 0 && (
            <div className="text-sm text-slate-500 py-4">No tracking events yet.</div>
          )}
          {events.map((e, idx) => {
            const Icon = e.icon;
            const c = stageColors[e.key] || stageColors.created;
            return (
              <div key={idx} className="relative mb-5 last:mb-0" data-testid={`tracking-event-${e.key}-${idx}`}>
                <div
                  className="absolute -left-9 top-0 w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ background: c.bg, border: `2px solid ${c.dot}`, boxShadow: '0 0 0 4px #FFFFFF' }}
                >
                  <Icon size={13} weight="bold" style={{ color: c.color }} />
                </div>
                <div
                  className="rounded-lg px-4 py-3 border"
                  style={{ background: '#FFFFFF', borderColor: 'var(--erp-border)', boxShadow: '0 6px 16px rgba(19,35,58,0.045)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold" style={{ color: 'var(--erp-text)' }}>{e.title}</div>
                      <div className="text-xs mt-1 flex items-center gap-1" style={{ color: '#52677D' }}>
                        <User size={11} weight="bold" /> {e.by || '—'}
                      </div>
                      {e.remarks && (
                        <div className="text-xs mt-2 break-words rounded-md px-3 py-2" style={{ color: '#334155', background: '#F6F9FC', border: '1px solid #EDF2F7' }}>{e.remarks}</div>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold whitespace-nowrap" style={{ color: '#7C8FA3' }}>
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
