import React, { useState } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { PaperPlaneRight, X, CalendarBlank } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useERP, paymentTermsSummary } from '../context/ERPContext';

const round2 = (v) => Math.round(v * 100) / 100;

export const SendPODialog = ({ open, onOpenChange, po, vendor, billingLocation, type }) => {
  const { updateTrackerEntry } = useERP();
  const companyName = billingLocation?.name || 'JR TechLabs Pvt.Ltd';

  const pt = po?.paymentTerms;
  const paymentType = pt?.paymentType || 'Full Payment';
  const summary = paymentTermsSummary(pt);

  const formatPaymentTerms = () => {
    if (summary) return summary + (pt?.notes ? ` | Notes: ${pt.notes}` : '');
    return vendor?.paymentTerms || 'N/A';
  };

  // ── Build a schedule mirroring the PO's Payment Type ──────────────────────
  const buildScheduleFromPaymentTerms = () => {
    const total = round2(parseFloat(po?.totalAmount || 0));
    if (!pt?.paymentType) {
      return [{ label: 'Full Payment', amount: total ? String(total) : '', dueDate: '', narration: '' }];
    }
    const t = pt.paymentType;

    if (t === 'Full Payment') {
      return [{
        label: 'Full Payment',
        amount: total ? String(total) : '',
        dueDate: pt.dueDate || '',
        narration: pt.condition || ''
      }];
    }
    if (t === 'Advance') {
      const adv = round2(Number(pt.advanceAmount || 0));
      const bal = round2(Number(pt.balanceAmount || Math.max(0, total - adv)));
      const advLabel = (pt.advanceMode || '%') === '%'
        ? `${pt.advancePercent || ''}% Advance`.trim()
        : 'Advance';
      return [
        { label: advLabel || 'Advance', amount: adv ? String(adv) : '', dueDate: pt.dueDate || '', narration: pt.notes || '' },
        { label: 'Balance', amount: bal ? String(bal) : '', dueDate: pt.balanceDueDate || '', narration: pt.balanceCondition || '' }
      ];
    }
    if (t === 'Credit' || t === 'Credit Days') {
      const days = pt.creditDays === 'Custom' ? pt.customCreditDays : pt.creditDays;
      const creditAmt = round2(Number(pt.creditAmount || total));
      return [{
        label: `Credit${days ? ' (' + days + ' days)' : ''}`,
        amount: creditAmt ? String(creditAmt) : '',
        dueDate: pt.dueDate || '',
        narration: pt.notes || `${days || ''} days credit from PO date`
      }];
    }
    if (t === 'Payment with Slots' || t === 'Slots') {
      const slots = pt.slots || [];
      if (slots.length === 0) return [{ label: 'Advance', amount: '', dueDate: '', narration: '' }];
      return slots.map((s, i) => ({
        label: s.label || (i === 0 ? 'Advance' : `Slot ${i}`),
        amount: String(s.amount || ''),
        dueDate: s.dueDate || '',
        narration: s.narration || ''
      }));
    }
    if (t === 'Hybrid') {
      const adv = round2(Number(pt.advanceAmount || 0));
      const bal = round2(Number(pt.balanceAmount || Math.max(0, total - adv)));
      return [
        { label: `${pt.advancePercent || ''}% Advance`.trim() || 'Advance', amount: adv ? String(adv) : '', dueDate: pt.dueDate || '', narration: pt.notes || '' },
        { label: 'Balance', amount: bal ? String(bal) : '', dueDate: pt.balanceDueDate || '', narration: pt.creditDays ? `On ${pt.creditDays} days credit` : 'On dispatch' }
      ];
    }
    if (t === 'Custom') {
      const rows = [];
      if (pt.advancePercent || pt.advanceAmount) {
        const adv = round2(Number(pt.advanceAmount || 0));
        rows.push({
          label: (pt.advanceMode || '%') === '%' ? `${pt.advancePercent || ''}% Advance`.trim() : 'Advance',
          amount: adv ? String(adv) : '',
          dueDate: pt.dueDate || '',
          narration: pt.customText || ''
        });
      }
      if (pt.balanceAmount || pt.balanceDueDate) {
        const bal = round2(Number(pt.balanceAmount || Math.max(0, total - Number(pt.advanceAmount || 0))));
        rows.push({
          label: 'Balance',
          amount: bal ? String(bal) : '',
          dueDate: pt.balanceDueDate || '',
          narration: ''
        });
      }
      if (rows.length === 0) {
        rows.push({
          label: 'Custom',
          amount: total ? String(total) : '',
          dueDate: pt.dueDate || '',
          narration: pt.customText || ''
        });
      }
      return rows;
    }
    return [{ label: 'Full Payment', amount: total ? String(total) : '', dueDate: '', narration: '' }];
  };

  // ── Email defaults ───────────────────────────────────────────────────────
  const buildScheduleLines = (rows) => rows
    .filter(r => parseFloat(r.amount || 0) > 0)
    .map((r, i) => `${i + 1}. ${r.label}: ₹${Number(r.amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${r.dueDate ? ` — Due: ${r.dueDate}` : ''}${r.narration ? ` (${r.narration})` : ''}`)
    .join('\n');

  const getDefaults = (rows) => {
    let to = '';
    let subject = '';
    let message = '';
    const ptLine = `Payment Terms: ${formatPaymentTerms()}`;
    const typeLine = `Payment Type: ${paymentType}`;
    const scheduleBlock = rows && rows.length ? `\nPayment Schedule:\n${buildScheduleLines(rows)}\n` : '';

    switch (type) {
      case 'vendor':
        to = vendor?.email || '';
        subject = `Purchase Order ${po?.poNumber} - ${companyName}`;
        message = `Dear ${vendor?.name},\n\nPlease find the Purchase Order details below:\n\nPO No: ${po?.poNumber}\nPO Date: ${po?.poDate}\nTotal Amount: ₹${po?.totalAmount?.toLocaleString('en-IN')}\n${typeLine}\n${ptLine}\n\nItems:\n${po?.items?.map((item, i) => `${i + 1}. ${item.productName} - Qty: ${item.quantity}, Rate: ₹${item.rate.toLocaleString('en-IN')}`).join('\n')}\n\nKindly acknowledge receipt and confirm delivery timeline.\n\nRegards,\n${companyName}`;
        break;
      case 'accounts':
        to = billingLocation?.email || 'accounts@jrtechlabs.com';
        subject = `Payment Request - ${po?.poNumber} - ${vendor?.name}`;
        message = `Dear Accounts Team,\n\nPlease find the Purchase Order payment request below:\n\nPO No: ${po?.poNumber}\nVendor: ${vendor?.name}\nTotal PO Amount: ₹${po?.totalAmount?.toLocaleString('en-IN')}\n${typeLine}\n${ptLine}\n${scheduleBlock}\nPlease process payment as per the schedule above.\n\nRegards,\nPurchase Department`;
        break;
      case 'warehouse':
        to = 'warehouse@jrtechlabs.com';
        subject = `Inward Notice - ${po?.poNumber} - ${vendor?.name}`;
        message = `Dear Warehouse Team,\n\nPlease find the Purchase Order details below:\n\nPO No: ${po?.poNumber}\nVendor: ${vendor?.name}\n${typeLine}\n${ptLine}\n\nExpected Items:\n${po?.items?.map((item, i) => `${i + 1}. ${item.productName} (${item.modelNumber}) - Qty: ${item.quantity}`).join('\n')}\n\nPlease prepare for inward receipt and inspection.\n\nRegards,\nPurchase Department`;
        break;
      default:
        break;
    }
    return { to, subject, message };
  };

  const [schedule, setSchedule] = useState([]);
  const [emailData, setEmailData] = useState({ to: '', subject: '', message: '' });

  const totalAmount = parseFloat(po?.totalAmount || 0);

  // Re-seed everything when the dialog opens for a new PO/type
  React.useEffect(() => {
    if (open && po && vendor) {
      const rows = buildScheduleFromPaymentTerms();
      setSchedule(rows);
      setEmailData(getDefaults(rows));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, type, po?.id]);

  // Refresh email preview whenever the schedule is edited (Accounts only)
  React.useEffect(() => {
    if (open && type === 'accounts' && po && vendor) {
      setEmailData(prev => ({ ...prev, message: getDefaults(schedule).message }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedule]);

  const scheduleTotal = schedule.reduce((s, sp) => s + parseFloat(sp.amount || 0), 0);
  const balanceDiff = totalAmount - scheduleTotal;
  const remaining = Math.max(0, balanceDiff);
  const isBalanced = totalAmount > 0 && Math.abs(balanceDiff) < 0.01;
  const isOverAllocated = totalAmount > 0 && scheduleTotal - totalAmount > 0.01;
  const canAddRow = totalAmount > 0 && !isBalanced && !isOverAllocated && remaining > 0.01;

  const updateRow = (index, field, value) => {
    setSchedule(prev => {
      const next = prev.map(s => ({ ...s }));
      if (field !== 'amount') {
        next[index] = { ...next[index], [field]: value };
        return next;
      }
      let amt = value === '' ? '' : Math.max(0, parseFloat(value) || 0);
      if (amt !== '' && totalAmount > 0) {
        const others = next.reduce((s, sp, i) => i === index ? s : s + (parseFloat(sp.amount) || 0), 0);
        const maxAllowed = round2(Math.max(0, totalAmount - others));
        if (amt > maxAllowed) amt = maxAllowed;
        amt = String(amt);
      }
      next[index] = { ...next[index], amount: amt };
      return next;
    });
  };

  const addRow = () => {
    if (totalAmount > 0 && remaining <= 0.01) {
      toast.info('Total is already fully allocated.');
      return;
    }
    setSchedule(prev => {
      const allocated = prev.reduce((s, sp) => s + (parseFloat(sp.amount) || 0), 0);
      const rem = totalAmount > 0 ? round2(Math.max(0, totalAmount - allocated)) : 0;
      return [
        ...prev,
        {
          label: prev.length === 0 ? 'Advance' : `Slot ${prev.length}`,
          amount: rem > 0 ? String(rem) : '',
          dueDate: '',
          narration: ''
        }
      ];
    });
  };

  const removeRow = (index) => {
    setSchedule(prev => prev.length <= 1 ? prev : prev.filter((_, i) => i !== index));
  };

  const handleSendEmail = () => {
    if (type === 'accounts' && po?.id) {
      if (totalAmount > 0 && !isBalanced) {
        toast.error('Schedule amounts must equal the total PO amount before sending.');
        return;
      }
      const rows = schedule
        .filter(sp => parseFloat(sp.amount || 0) > 0)
        .map(sp => ({
          label: sp.label,
          amount: sp.amount,
          dueDate: sp.dueDate,
          narration: sp.narration,
          paid: false,
          paidAt: ''
        }));
      updateTrackerEntry(po.id, 'accounts', {
        paymentSchedule: rows,
        paymentTermsSummary: summary,
        paymentType
      });
    }
    toast.success(`Email sent to ${emailData.to} (MOCKED)`);
    onOpenChange(false);
  };

  const getDialogTitle = () => {
    switch (type) {
      case 'vendor': return `Send PO to Vendor — ${vendor?.name}`;
      case 'accounts': return 'Send to Accounts Team';
      case 'warehouse': return 'Send to Warehouse Team';
      default: return 'Send PO';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby="send-po-description">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold" style={{ fontFamily: 'Chivo, sans-serif' }}>
            {getDialogTitle()}
          </DialogTitle>
          <p id="send-po-description" className="sr-only">Send purchase order via email</p>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* To */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">TO</Label>
            <Input
              value={emailData.to}
              onChange={(e) => setEmailData({ ...emailData, to: e.target.value })}
              className="mt-1"
              data-testid="email-to-input"
            />
          </div>

          {/* Subject */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">SUBJECT</Label>
            <Input
              value={emailData.subject}
              onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
              className="mt-1"
              data-testid="email-subject-input"
            />
          </div>

          {/* Payment Schedule for Accounts — mirrors PO's Payment Type */}
          {type === 'accounts' && (
            <div className="bg-amber-50 border border-amber-200 rounded-sm p-5">
              <div className="flex items-center gap-2 mb-3">
                <CalendarBlank size={18} className="text-amber-700" weight="bold" />
                <span className="text-sm font-bold text-amber-900">Payment Schedule</span>
                <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold uppercase tracking-wider" data-testid="payment-type-badge">
                  {paymentType}
                </span>
              </div>

              {/* Total + Summary */}
              <div className="bg-white rounded-sm px-4 py-3 border border-amber-100 mb-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-900">Total PO Amount</span>
                  <span className="text-base font-bold text-amber-900" data-testid="po-total-amount">
                    ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                </div>
                {summary && (
                  <div className="text-xs text-slate-700 border-t border-amber-100 pt-1.5" data-testid="accounts-payment-summary">
                    <span className="font-semibold text-slate-500">Payment Terms: </span>{summary}
                  </div>
                )}
              </div>

              {/* Schedule rows */}
              <div className="space-y-4">
                {schedule.map((row, index) => (
                  <div key={index} className="bg-white rounded-sm p-4 border border-amber-100 relative" data-testid={`schedule-row-${index}`}>
                    <div className="flex items-center justify-between mb-3">
                      <Input
                        value={row.label}
                        onChange={(e) => updateRow(index, 'label', e.target.value)}
                        className="text-sm font-bold text-amber-900 border-0 px-0 h-7 focus-visible:ring-0 w-auto bg-transparent"
                        data-testid={`schedule-label-${index}`}
                      />
                      {schedule.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="text-red-400 hover:text-red-600"
                          aria-label={`Remove ${row.label}`}
                          data-testid={`remove-row-${index}`}
                        >
                          <X size={14} weight="bold" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-semibold text-amber-900">Amount</Label>
                        <Input
                          type="number"
                          min="0"
                          max={totalAmount || undefined}
                          placeholder="0.00"
                          value={row.amount}
                          onChange={(e) => updateRow(index, 'amount', e.target.value)}
                          className="mt-1"
                          data-testid={`schedule-amount-${index}`}
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-semibold text-amber-900">Due Date</Label>
                        <Input
                          type="date"
                          value={row.dueDate}
                          onChange={(e) => updateRow(index, 'dueDate', e.target.value)}
                          className="mt-1"
                          data-testid={`schedule-due-date-${index}`}
                        />
                      </div>
                    </div>
                    <div className="mt-2">
                      <Label className="text-xs font-semibold text-amber-900">Narration</Label>
                      <Input
                        placeholder="Narration..."
                        value={row.narration}
                        onChange={(e) => updateRow(index, 'narration', e.target.value)}
                        className="mt-1"
                        data-testid={`schedule-narration-${index}`}
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addRow}
                  disabled={!canAddRow}
                  className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-sm border-2 border-dashed text-sm font-semibold transition-colors ${
                    canAddRow
                      ? 'border-amber-400 text-amber-800 bg-white hover:bg-amber-100 cursor-pointer'
                      : 'border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                  }`}
                  data-testid="add-row-btn"
                >
                  {canAddRow
                    ? `+ Add Row (Remaining: ₹${remaining.toLocaleString('en-IN', { maximumFractionDigits: 2 })})`
                    : isBalanced
                      ? '✓ Fully Allocated — Cannot Add More'
                      : '+ Add Row'}
                </button>

                <div
                  className={`flex items-center justify-between text-xs font-semibold px-3 py-2 rounded-sm border ${
                    isBalanced
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : isOverAllocated
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                  data-testid="schedule-balance-indicator"
                >
                  <span>
                    Allocated: ₹{scheduleTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    {' / '}
                    ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                  <span>
                    {isBalanced
                      ? '✅ Amount Balanced'
                      : isOverAllocated
                        ? `❌ Over by ₹${(scheduleTotal - totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                        : `❌ ₹${balanceDiff.toLocaleString('en-IN', { maximumFractionDigits: 2 })} remaining`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Preview */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">PREVIEW</Label>
            <Textarea
              value={emailData.message}
              onChange={(e) => setEmailData({ ...emailData, message: e.target.value })}
              rows={12}
              className="mt-1 text-sm bg-amber-50 border-amber-200 font-mono"
              data-testid="email-preview-textarea"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSendEmail}
              className="bg-[#002FA7] hover:bg-[#00227A] text-white px-6"
              data-testid="send-email-button"
            >
              <PaperPlaneRight size={16} className="mr-2" weight="fill" />
              Send Email
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
