import React, { useState } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { PaperPlaneRight, X, CalendarBlank, CurrencyCircleDollar } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useERP, paymentTermsSummary } from '../context/ERPContext';

export const SendPODialog = ({ open, onOpenChange, po, vendor, billingLocation, type }) => {
  const { updateTrackerEntry } = useERP();
  const companyName = billingLocation?.name || 'JR TechLabs Pvt.Ltd';

  const formatPaymentTerms = () => {
    const pt = po?.paymentTerms;
    const summary = paymentTermsSummary(pt);
    if (summary) {
      return summary + (pt?.notes ? ` | Notes: ${pt.notes}` : '');
    }
    return vendor?.paymentTerms || 'N/A';
  };

  // Pre-build payment schedule from PO paymentTerms (slots/credit/hybrid)
  const buildScheduleFromPaymentTerms = () => {
    const pt = po?.paymentTerms;
    if (!pt) return null;
    if (pt.paymentType === 'Payment with Slots' && (pt.slots || []).length > 0) {
      return pt.slots.map((s, i) => ({
        label: s.label || (i === 0 ? 'Advance' : `Slot ${i}`),
        amount: String(s.amount || ''),
        dueDate: s.dueDate || '',
        narration: s.narration || ''
      }));
    }
    if (pt.paymentType === 'Hybrid') {
      const adv = Number(pt.advanceAmount || 0);
      const bal = Number(pt.balanceAmount || (Number(po?.totalAmount || 0) - adv));
      return [
        { label: 'Advance', amount: String(adv || ''), dueDate: '', narration: `${pt.advancePercent || ''}% advance` },
        { label: 'Balance', amount: String(bal || ''), dueDate: pt.creditDays ? '' : '', narration: pt.creditDays ? `On ${pt.creditDays} days credit` : 'On dispatch' }
      ];
    }
    return null;
  };

  const getDefaults = () => {
    let to = '';
    let subject = '';
    let message = '';
    const ptLine = `Payment Terms: ${formatPaymentTerms()}`;

    switch (type) {
      case 'vendor':
        to = vendor?.email || '';
        subject = `Purchase Order ${po?.poNumber} - ${companyName}`;
        message = `Dear ${vendor?.name},\n\nPlease find the Purchase Order details below:\n\nPO No: ${po?.poNumber}\nPO Date: ${po?.poDate}\nTotal Amount: ₹${po?.totalAmount?.toLocaleString('en-IN')}\n${ptLine}\n\nItems:\n${po?.items?.map((item, i) => `${i + 1}. ${item.productName} - Qty: ${item.quantity}, Rate: ₹${item.rate.toLocaleString('en-IN')}`).join('\n')}\n\nKindly acknowledge receipt and confirm delivery timeline.\n\nRegards,\n${companyName}`;
        break;
      case 'accounts':
        to = billingLocation?.email || 'accounts@jrtechlabs.com';
        subject = `Payment Request - ${po?.poNumber} - ${vendor?.name}`;
        message = `Dear Accounts Team,\n\nPlease find the Purchase Order details below:\n\nPO No: ${po?.poNumber}\nVendor: ${vendor?.name}\nTotal Amount: ₹${po?.totalAmount?.toLocaleString('en-IN')}\n${ptLine}\n\nPlease process payment as per the attached schedule.\n\nRegards,\nPurchase Department`;
        break;
      case 'warehouse':
        to = 'warehouse@jrtechlabs.com';
        subject = `Inward Notice - ${po?.poNumber} - ${vendor?.name}`;
        message = `Dear Warehouse Team,\n\nPlease find the Purchase Order details below:\n\nPO No: ${po?.poNumber}\nVendor: ${vendor?.name}\n${ptLine}\n\nExpected Items:\n${po?.items?.map((item, i) => `${i + 1}. ${item.productName} (${item.modelNumber}) - Qty: ${item.quantity}`).join('\n')}\n\nPlease prepare for inward receipt and inspection.\n\nRegards,\nPurchase Department`;
        break;
      default:
        break;
    }
    return { to, subject, message };
  };

  const labelFor = (idx) => idx === 0 ? 'Advance' : `Slot ${idx}`;
  const makeInitialSplits = () => [{ label: 'Advance', amount: '', dueDate: '', narration: '' }];

  const [emailData, setEmailData] = useState(getDefaults());
  const [isSplitPayment, setIsSplitPayment] = useState(false);
  const [fullPayment, setFullPayment] = useState({ dueDate: '', narration: '' });
  const [splits, setSplits] = useState(makeInitialSplits());

  const totalAmount = parseFloat(po?.totalAmount || 0);

  React.useEffect(() => {
    if (open && po && vendor) {
      setEmailData(getDefaults());
      // Pre-fill from PO payment terms if available
      const prebuilt = buildScheduleFromPaymentTerms();
      const pt = po?.paymentTerms;
      if (prebuilt && prebuilt.length > 0) {
        setIsSplitPayment(true);
        setSplits(prebuilt);
        setFullPayment({ dueDate: '', narration: '' });
      } else if (pt?.paymentType === 'Credit') {
        setIsSplitPayment(false);
        setFullPayment({
          dueDate: pt.dueDate || '',
          narration: `Credit ${pt.creditDays === 'Custom' ? pt.customCreditDays : pt.creditDays} days from PO date`
        });
        setSplits(makeInitialSplits());
      } else {
        setIsSplitPayment(false);
        setFullPayment({ dueDate: '', narration: '' });
        setSplits(makeInitialSplits());
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, type, po?.id]);

  const splitTotal = splits.reduce((s, sp) => s + parseFloat(sp.amount || 0), 0);
  const balanceDiff = totalAmount - splitTotal;
  const remaining = Math.max(0, balanceDiff);
  const isBalanced = totalAmount > 0 && Math.abs(balanceDiff) < 0.01;
  const isOverAllocated = totalAmount > 0 && splitTotal - totalAmount > 0.01;
  const canAddSplit = totalAmount > 0 && !isBalanced && !isOverAllocated && remaining > 0.01;

  const handleSendEmail = () => {
    if (type === 'accounts' && po?.id) {
      if (isSplitPayment && totalAmount > 0 && !isBalanced) {
        toast.error('Split amounts must equal the total PO amount before sending.');
        return;
      }
      const schedule = isSplitPayment
        ? splits
            .filter(sp => parseFloat(sp.amount || 0) > 0)
            .map(sp => ({
              label: sp.label,
              amount: sp.amount,
              dueDate: sp.dueDate,
              narration: sp.narration,
              paid: false,
              paidAt: ''
            }))
        : [{ label: 'Full Payment', amount: po?.totalAmount || '', dueDate: fullPayment.dueDate, paid: false, paidAt: '' }];
      updateTrackerEntry(po.id, 'accounts', { paymentSchedule: schedule });
    }
    toast.success(`Email sent to ${emailData.to} (MOCKED)`);
    onOpenChange(false);
  };

  const round2 = (v) => Math.round(v * 100) / 100;

  const updateSplit = (index, field, value) => {
    setSplits(prev => {
      const next = prev.map(s => ({ ...s }));
      if (field !== 'amount') {
        next[index] = { ...next[index], [field]: value };
        return next;
      }
      // For amount, cap so total never exceeds totalAmount, prevent negatives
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

  const addSplit = () => {
    if (totalAmount > 0 && remaining <= 0.01) {
      toast.info('Total is already fully allocated.');
      return;
    }
    setSplits(prev => {
      const allocated = prev.reduce((s, sp) => s + (parseFloat(sp.amount) || 0), 0);
      const rem = totalAmount > 0 ? round2(Math.max(0, totalAmount - allocated)) : 0;
      return [
        ...prev,
        {
          label: labelFor(prev.length),
          amount: rem > 0 ? String(rem) : '',
          dueDate: '',
          narration: ''
        }
      ];
    });
  };

  const removeSplit = (index) => {
    setSplits(prev => {
      if (prev.length <= 1) return prev;
      // re-label so they stay sequential
      return prev.filter((_, i) => i !== index).map((sp, i) => ({ ...sp, label: labelFor(i) }));
    });
  };

  const getDialogTitle = () => {
    switch (type) {
      case 'vendor':
        return `Send PO to Vendor — ${vendor?.name}`;
      case 'accounts':
        return 'Send to Accounts Team';
      case 'warehouse':
        return 'Send to Warehouse Team';
      default:
        return 'Send PO';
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
          {/* To Field */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">TO</Label>
            <Input
              value={emailData.to}
              onChange={(e) => setEmailData({ ...emailData, to: e.target.value })}
              className="mt-1"
              data-testid="email-to-input"
            />
          </div>

          {/* Subject Field */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">SUBJECT</Label>
            <Input
              value={emailData.subject}
              onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
              className="mt-1"
              data-testid="email-subject-input"
            />
          </div>

          {/* Payment Schedule for Accounts */}
          {type === 'accounts' && (
            <div className="bg-amber-50 border border-amber-200 rounded-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <CalendarBlank size={18} className="text-amber-700" weight="bold" />
                  <span className="text-sm font-bold text-amber-900">Payment Schedule</span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isSplitPayment}
                    onChange={(e) => setIsSplitPayment(e.target.checked)}
                    className="w-4 h-4 accent-purple-600"
                    data-testid="split-payment-checkbox"
                  />
                  <span className="text-xs font-semibold text-purple-700 flex items-center gap-1">
                    <CurrencyCircleDollar size={14} weight="bold" />
                    Split Payment
                  </span>
                </label>
              </div>

              {/* Total Payment Amount */}
              <div className="flex items-center justify-between bg-white rounded-sm px-4 py-3 border border-amber-100 mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-900">Total Payment Amount</span>
                <span className="text-base font-bold text-amber-900" data-testid="po-total-amount">
                  ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </span>
              </div>

              {!isSplitPayment ? (
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs font-semibold text-red-600">Due Date</Label>
                    <Input
                      type="date"
                      value={fullPayment.dueDate}
                      onChange={(e) => setFullPayment({ ...fullPayment, dueDate: e.target.value })}
                      className="mt-1"
                      data-testid="full-payment-due-date"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-red-600">Narration</Label>
                    <Input
                      placeholder={`e.g. Full payment against ${po?.poNumber}...`}
                      value={fullPayment.narration}
                      onChange={(e) => setFullPayment({ ...fullPayment, narration: e.target.value })}
                      className="mt-1"
                      data-testid="full-payment-narration"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {splits.map((split, index) => (
                    <div key={index} className="bg-white rounded-sm p-4 border border-amber-100 relative">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm font-bold text-amber-900">{split.label}</span>
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => removeSplit(index)}
                            className="text-red-400 hover:text-red-600"
                            aria-label={`Remove ${split.label}`}
                            data-testid={`remove-split-${index}`}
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
                            value={split.amount}
                            onChange={(e) => updateSplit(index, 'amount', e.target.value)}
                            className="mt-1"
                            data-testid={`split-amount-${index}`}
                          />
                        </div>
                        <div>
                          <Label className="text-xs font-semibold text-amber-900">Due Date</Label>
                          <Input
                            type="date"
                            value={split.dueDate}
                            onChange={(e) => updateSplit(index, 'dueDate', e.target.value)}
                            className="mt-1"
                            data-testid={`split-due-date-${index}`}
                          />
                        </div>
                      </div>
                      <div className="mt-2">
                        <Input
                          placeholder="Narration..."
                          value={split.narration}
                          onChange={(e) => updateSplit(index, 'narration', e.target.value)}
                          data-testid={`split-narration-${index}`}
                        />
                      </div>
                    </div>
                  ))}

                  {/* + Add Split Button — disabled when balance fully allocated */}
                  <button
                    type="button"
                    onClick={addSplit}
                    disabled={!canAddSplit}
                    className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-sm border-2 border-dashed text-sm font-semibold transition-colors ${
                      canAddSplit
                        ? 'border-amber-400 text-amber-800 bg-white hover:bg-amber-100 cursor-pointer'
                        : 'border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                    }`}
                    data-testid="add-split-btn"
                  >
                    {canAddSplit
                      ? `+ Add Split (Remaining: ₹${remaining.toLocaleString('en-IN', { maximumFractionDigits: 2 })})`
                      : isBalanced
                        ? '✓ Fully Allocated — Cannot Add More'
                        : '+ Add Split'}
                  </button>

                  {/* Balance Validation */}
                  <div
                    className={`flex items-center justify-between text-xs font-semibold px-3 py-2 rounded-sm border ${
                      isBalanced
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isOverAllocated
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                    data-testid="split-balance-indicator"
                  >
                    <span>
                      Allocated: ₹{splitTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      {' / '}
                      ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                    <span>
                      {isBalanced
                        ? '✅ Amount Balanced'
                        : isOverAllocated
                          ? `❌ Over by ₹${(splitTotal - totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
                          : `❌ Amount Not Balanced (₹${balanceDiff.toLocaleString('en-IN', { maximumFractionDigits: 2 })} remaining)`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Preview */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">PREVIEW</Label>
            <Textarea
              value={emailData.message}
              onChange={(e) => setEmailData({ ...emailData, message: e.target.value })}
              rows={10}
              className="mt-1 text-sm bg-amber-50 border-amber-200"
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
