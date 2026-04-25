import React, { useEffect, useMemo } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Plus, X, Warning, CheckCircle } from '@phosphor-icons/react';
import { computeDueDate, paymentTermsSummary } from '../context/ERPContext';

const PAYMENT_TYPES = [
  'Full Payment',
  'Advance',
  'Credit',
  'Payment with Slots',
  'Hybrid',
  'Custom'
];

const CREDIT_DAY_OPTIONS = ['15', '30', '45', '60', '90', 'Custom'];

const round2 = (v) => Math.round(v * 100) / 100;
const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const PaymentTermsConfig = ({ value, onChange, totalAmount = 0, poDate, dataTestId = 'payment-terms-config' }) => {
  const pt = value || { paymentType: 'Full Payment' };
  const set = (patch) => onChange({ ...pt, ...patch });

  // ── Type switch — initialise only the fields that type needs ─────────────
  const switchType = (newType) => {
    if (newType === pt.paymentType) return;
    const base = { paymentType: newType, notes: pt.notes || '' };
    if (newType === 'Full Payment')         onChange({ ...base, dueDate: '', condition: 'On delivery' });
    else if (newType === 'Advance')         onChange({ ...base, advanceMode: '%', advancePercent: 30, advanceAmount: '', dueDate: '', balanceAmount: '', balanceDueDate: '', balanceCondition: 'Before delivery' });
    else if (newType === 'Credit')          onChange({ ...base, creditDays: '30', customCreditDays: '', creditAmount: '', dueDate: '' });
    else if (newType === 'Payment with Slots') onChange({ ...base, slots: [{ label: 'Advance', amount: '', dueDate: '', narration: '' }] });
    else if (newType === 'Hybrid')          onChange({ ...base, advancePercent: 50, creditDays: '30', dueDate: '', balanceDueDate: '' });
    else if (newType === 'Custom')          onChange({ ...base, customText: '', advanceMode: '', advancePercent: '', advanceAmount: '', dueDate: '', balanceAmount: '', balanceDueDate: '' });
  };

  // ── Credit due-date auto-calc + auto-fill credit amount ──────────────────
  const creditDueDate = useMemo(() => {
    if (pt.paymentType !== 'Credit') return '';
    return computeDueDate(poDate, pt.creditDays === 'Custom' ? pt.customCreditDays : pt.creditDays);
  }, [pt.paymentType, pt.creditDays, pt.customCreditDays, poDate]);

  useEffect(() => {
    if (pt.paymentType === 'Credit' && creditDueDate && pt.dueDate !== creditDueDate) {
      set({ dueDate: creditDueDate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creditDueDate]);

  useEffect(() => {
    if (pt.paymentType === 'Credit' && totalAmount > 0 && (pt.creditAmount === '' || pt.creditAmount == null)) {
      set({ creditAmount: round2(totalAmount) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pt.paymentType, totalAmount]);

  // ── Advance maths (amount auto + balance auto) ──────────────────────────
  const advanceAmt = useMemo(() => {
    if (pt.paymentType !== 'Advance' && pt.paymentType !== 'Custom') return 0;
    if ((pt.advanceMode || '%') === '%') return round2((Number(totalAmount) || 0) * (Number(pt.advancePercent) || 0) / 100);
    return round2(Number(pt.advanceAmount) || 0);
  }, [pt.paymentType, pt.advanceMode, pt.advancePercent, pt.advanceAmount, totalAmount]);
  const advanceBalance = round2((Number(totalAmount) || 0) - advanceAmt);

  // Keep advanceAmount/balanceAmount in state so they flow downstream + show in summary
  useEffect(() => {
    if (pt.paymentType === 'Advance') {
      const newAdv = (pt.advanceMode || '%') === '%' ? advanceAmt : pt.advanceAmount;
      if (pt.advanceAmount !== newAdv || pt.balanceAmount !== advanceBalance) {
        set({ advanceAmount: newAdv, balanceAmount: advanceBalance });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pt.paymentType, pt.advanceMode, pt.advancePercent, totalAmount]);

  // ── Hybrid maths ─────────────────────────────────────────────────────────
  const hybridAdv = Number(pt.advancePercent) || 0;
  const hybridAdvAmt = round2((Number(totalAmount) || 0) * hybridAdv / 100);
  const hybridBalAmt = round2((Number(totalAmount) || 0) - hybridAdvAmt);
  useEffect(() => {
    if (pt.paymentType === 'Hybrid' && totalAmount > 0) {
      if (pt.advanceAmount !== hybridAdvAmt || pt.balanceAmount !== hybridBalAmt) {
        set({ advanceAmount: hybridAdvAmt, balanceAmount: hybridBalAmt });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pt.paymentType, hybridAdv, totalAmount]);

  // ── Slots maths ──────────────────────────────────────────────────────────
  const slots = pt.slots || [];
  const slotTotal = slots.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
  const slotDiff = round2((Number(totalAmount) || 0) - slotTotal);
  const slotsBalanced = totalAmount > 0 && Math.abs(slotDiff) < 0.01;
  const slotsOver = totalAmount > 0 && slotDiff < -0.01;

  const updateSlot = (idx, field, val) => {
    const next = slots.map((s, i) => (i === idx ? { ...s, [field]: val } : s));
    if (field === 'amount') {
      let amt = val === '' ? '' : Math.max(0, parseFloat(val) || 0);
      if (amt !== '' && totalAmount > 0) {
        const others = next.reduce((sum, s, i) => i === idx ? sum : sum + (parseFloat(s.amount) || 0), 0);
        const max = round2(Math.max(0, totalAmount - others));
        if (amt > max) amt = max;
        amt = String(amt);
      }
      next[idx] = { ...next[idx], amount: amt };
    }
    set({ slots: next });
  };
  const addSlot = () => {
    const remaining = totalAmount > 0 ? round2(Math.max(0, totalAmount - slotTotal)) : 0;
    const next = [...slots, {
      label: slots.length === 0 ? 'Advance' : `Slot ${slots.length}`,
      amount: remaining > 0 ? String(remaining) : '',
      dueDate: '',
      narration: ''
    }];
    set({ slots: next });
  };
  const removeSlot = (idx) => {
    if (slots.length <= 1) return;
    const next = slots.filter((_, i) => i !== idx).map((s, i) => ({
      ...s, label: i === 0 ? 'Advance' : `Slot ${i}`
    }));
    set({ slots: next });
  };

  // ── Custom maths (optional) ──────────────────────────────────────────────
  const customAdvAmt = useMemo(() => {
    if (pt.paymentType !== 'Custom') return 0;
    if ((pt.advanceMode || '%') === '%') return round2((Number(totalAmount) || 0) * (Number(pt.advancePercent) || 0) / 100);
    return round2(Number(pt.advanceAmount) || 0);
  }, [pt.paymentType, pt.advanceMode, pt.advancePercent, pt.advanceAmount, totalAmount]);

  useEffect(() => {
    if (pt.paymentType === 'Custom' && (pt.advancePercent || pt.advanceAmount)) {
      const newAdv = (pt.advanceMode || '%') === '%' ? customAdvAmt : pt.advanceAmount;
      if (pt.advanceAmount !== newAdv) set({ advanceAmount: newAdv });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pt.paymentType, pt.advanceMode, pt.advancePercent, totalAmount]);

  const summary = paymentTermsSummary(pt);

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3" data-testid={dataTestId}>
      {/* Type selector */}
      <div className="grid md:grid-cols-3 gap-3">
        <div>
          <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Payment Type *</Label>
          <Select value={pt.paymentType || ''} onValueChange={switchType}>
            <SelectTrigger className="mt-1" data-testid="payment-type-select"><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>
              {PAYMENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* FULL PAYMENT */}
      {pt.paymentType === 'Full Payment' && (
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs font-semibold text-slate-500">Due Date</Label>
            <Input type="date" value={pt.dueDate || ''} onChange={e => set({ dueDate: e.target.value })} className="mt-1" data-testid="full-due-date" />
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-500">Condition</Label>
            <Input value={pt.condition || ''} onChange={e => set({ condition: e.target.value })} placeholder="e.g. On delivery, On dispatch" className="mt-1" data-testid="full-condition" />
          </div>
        </div>
      )}

      {/* ADVANCE */}
      {pt.paymentType === 'Advance' && (
        <div className="space-y-3">
          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-500">Advance As</Label>
              <Select value={pt.advanceMode || '%'} onValueChange={v => set({ advanceMode: v })}>
                <SelectTrigger className="mt-1" data-testid="advance-mode"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="%">Percentage</SelectItem>
                  <SelectItem value="₹">Amount (₹)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(pt.advanceMode || '%') === '%' ? (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Advance %</Label>
                <Input type="number" min="0" max="100" value={pt.advancePercent ?? ''} onChange={e => set({ advancePercent: e.target.value })} className="mt-1" data-testid="advance-pct" />
                <span className="text-[11px] text-slate-500">= {fmt(advanceAmt)}</span>
              </div>
            ) : (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Advance Amount (₹)</Label>
                <Input type="number" min="0" value={pt.advanceAmount ?? ''} onChange={e => set({ advanceAmount: e.target.value })} className="mt-1" data-testid="advance-amt" />
              </div>
            )}
            <div>
              <Label className="text-xs font-semibold text-slate-500">Advance Due Date</Label>
              <Input type="date" value={pt.dueDate || ''} onChange={e => set({ dueDate: e.target.value })} className="mt-1" data-testid="advance-due-date" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Balance Amount</Label>
              <Input value={fmt(advanceBalance)} readOnly className="mt-1 bg-slate-100" />
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-500">Balance Due Date</Label>
              <Input type="date" value={pt.balanceDueDate || ''} onChange={e => set({ balanceDueDate: e.target.value })} className="mt-1" data-testid="advance-balance-due" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Balance Condition</Label>
              <Input value={pt.balanceCondition || ''} onChange={e => set({ balanceCondition: e.target.value })} placeholder="e.g. Before delivery, On dispatch" className="mt-1" data-testid="advance-balance-cond" />
            </div>
          </div>
        </div>
      )}

      {/* CREDIT */}
      {pt.paymentType === 'Credit' && (
        <div className="grid md:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs font-semibold text-slate-500">Credit Period *</Label>
            <Select value={pt.creditDays || '30'} onValueChange={v => set({ creditDays: v })}>
              <SelectTrigger className="mt-1" data-testid="credit-days-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CREDIT_DAY_OPTIONS.map(o => <SelectItem key={o} value={o}>{o === 'Custom' ? 'Custom days' : `${o} days`}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {pt.creditDays === 'Custom' && (
            <div>
              <Label className="text-xs font-semibold text-slate-500">Custom Days *</Label>
              <Input type="number" min="1" value={pt.customCreditDays || ''} onChange={e => set({ customCreditDays: e.target.value })} className="mt-1" data-testid="custom-credit-days" />
            </div>
          )}
          <div>
            <Label className="text-xs font-semibold text-slate-500">Credit Amount (₹)</Label>
            <Input type="number" min="0" value={pt.creditAmount ?? ''} onChange={e => set({ creditAmount: e.target.value })} className="mt-1" placeholder={totalAmount ? String(round2(totalAmount)) : ''} data-testid="credit-amount" />
            {totalAmount > 0 && <span className="text-[11px] text-slate-500">PO total: {fmt(totalAmount)}</span>}
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-500">Due Date {creditDueDate ? '(auto)' : ''}</Label>
            <Input type="date" value={pt.dueDate || creditDueDate} onChange={e => set({ dueDate: e.target.value })} className="mt-1" data-testid="credit-due-date" />
          </div>
        </div>
      )}

      {/* PAYMENT WITH SLOTS */}
      {pt.paymentType === 'Payment with Slots' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Slots</span>
            {totalAmount > 0 && (
              <span className="text-xs text-slate-500">Total of all slots must equal {fmt(totalAmount)}</span>
            )}
          </div>
          {slots.map((slot, idx) => (
            <div key={idx} className="bg-white rounded-md p-3 border border-slate-200 grid grid-cols-12 gap-3 items-end" data-testid={`payment-slot-${idx}`}>
              <div className="col-span-2">
                <Label className="text-xs font-semibold text-slate-500">Label</Label>
                <Input value={slot.label || ''} onChange={e => updateSlot(idx, 'label', e.target.value)} className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-xs font-semibold text-slate-500">Amount (₹)</Label>
                <Input type="number" min="0" value={slot.amount} onChange={e => updateSlot(idx, 'amount', e.target.value)} className="mt-1" data-testid={`slot-amount-${idx}`} />
              </div>
              <div className="col-span-2">
                <Label className="text-xs font-semibold text-slate-500">Due Date</Label>
                <Input type="date" value={slot.dueDate || ''} onChange={e => updateSlot(idx, 'dueDate', e.target.value)} className="mt-1" />
              </div>
              <div className="col-span-5">
                <Label className="text-xs font-semibold text-slate-500">Narration</Label>
                <Input value={slot.narration || ''} onChange={e => updateSlot(idx, 'narration', e.target.value)} className="mt-1" placeholder="e.g. against PI; on dispatch" />
              </div>
              <div className="col-span-1 flex justify-end">
                {slots.length > 1 && (
                  <button type="button" onClick={() => removeSlot(idx)} className="p-2 hover:bg-red-50 rounded-md text-red-500" data-testid={`slot-remove-${idx}`}>
                    <X size={14} weight="bold" />
                  </button>
                )}
              </div>
            </div>
          ))}
          <button type="button" onClick={addSlot} className="w-full flex items-center justify-center gap-2 py-2 rounded-md border-2 border-dashed border-blue-300 text-sm font-semibold text-blue-700 hover:bg-blue-50" data-testid="add-slot-btn">
            <Plus size={14} weight="bold" /> Add Slot
          </button>
          {totalAmount > 0 && (
            <div className={`flex items-center justify-between text-xs font-semibold px-3 py-2 rounded-md border ${slotsBalanced ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : slotsOver ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`} data-testid="slots-balance">
              <span>Allocated: {fmt(slotTotal)} / {fmt(totalAmount)}</span>
              <span className="flex items-center gap-1">
                {slotsBalanced ? (<><CheckCircle size={14} weight="fill" /> Balanced</>)
                  : slotsOver ? (<><Warning size={14} weight="fill" /> Over by {fmt(Math.abs(slotDiff))}</>)
                  : (<><Warning size={14} weight="fill" /> {fmt(slotDiff)} remaining</>)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* HYBRID */}
      {pt.paymentType === 'Hybrid' && (
        <div className="grid md:grid-cols-4 gap-3">
          <div>
            <Label className="text-xs font-semibold text-slate-500">Advance %</Label>
            <Input type="number" min="0" max="100" value={pt.advancePercent ?? ''} onChange={e => set({ advancePercent: Number(e.target.value) })} className="mt-1" data-testid="hybrid-advance-pct" />
            <span className="text-[11px] text-slate-500">Advance: {fmt(hybridAdvAmt)} · Balance: {fmt(hybridBalAmt)}</span>
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-500">Advance Due Date</Label>
            <Input type="date" value={pt.dueDate || ''} onChange={e => set({ dueDate: e.target.value })} className="mt-1" data-testid="hybrid-due-date" />
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-500">Credit Days on Balance</Label>
            <Input type="number" min="0" value={pt.creditDays || ''} onChange={e => set({ creditDays: e.target.value })} className="mt-1" placeholder="0 = on dispatch" data-testid="hybrid-credit-days" />
          </div>
          <div>
            <Label className="text-xs font-semibold text-slate-500">Balance Due Date</Label>
            <Input type="date" value={pt.balanceDueDate || ''} onChange={e => set({ balanceDueDate: e.target.value })} className="mt-1" data-testid="hybrid-balance-due" />
          </div>
        </div>
      )}

      {/* CUSTOM — flexible, all optional */}
      {pt.paymentType === 'Custom' && (
        <div className="space-y-3">
          <div>
            <Label className="text-xs font-semibold text-slate-500">Custom Terms Text</Label>
            <Textarea
              value={pt.customText || ''}
              onChange={e => set({ customText: e.target.value })}
              placeholder="e.g. 20% advance after PO, 40% on dispatch, 40% after delivery"
              className="mt-1 min-h-[60px]"
              data-testid="custom-text"
            />
          </div>
          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-500">Advance As (optional)</Label>
              <Select value={pt.advanceMode || ''} onValueChange={v => set({ advanceMode: v })}>
                <SelectTrigger className="mt-1" data-testid="custom-advance-mode"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="%">Percentage</SelectItem>
                  <SelectItem value="₹">Amount (₹)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(pt.advanceMode || '') === '%' && (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Advance %</Label>
                <Input type="number" min="0" max="100" value={pt.advancePercent ?? ''} onChange={e => set({ advancePercent: e.target.value })} className="mt-1" data-testid="custom-advance-pct" />
                <span className="text-[11px] text-slate-500">= {fmt(customAdvAmt)}</span>
              </div>
            )}
            {(pt.advanceMode || '') === '₹' && (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Advance Amount (₹)</Label>
                <Input type="number" min="0" value={pt.advanceAmount ?? ''} onChange={e => set({ advanceAmount: e.target.value })} className="mt-1" data-testid="custom-advance-amt" />
              </div>
            )}
            {pt.advanceMode && (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Advance Due Date</Label>
                <Input type="date" value={pt.dueDate || ''} onChange={e => set({ dueDate: e.target.value })} className="mt-1" data-testid="custom-advance-due" />
              </div>
            )}
            {pt.advanceMode && (
              <div>
                <Label className="text-xs font-semibold text-slate-500">Balance Amount (₹)</Label>
                <Input type="number" min="0" value={pt.balanceAmount ?? ''} onChange={e => set({ balanceAmount: e.target.value })} className="mt-1" placeholder={totalAmount ? String(round2(totalAmount - customAdvAmt)) : ''} data-testid="custom-balance-amt" />
              </div>
            )}
          </div>
          {pt.advanceMode && (
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold text-slate-500">Balance Due Date</Label>
                <Input type="date" value={pt.balanceDueDate || ''} onChange={e => set({ balanceDueDate: e.target.value })} className="mt-1" data-testid="custom-balance-due" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional notes — every type */}
      {pt.paymentType && (
        <div>
          <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notes (optional)</Label>
          <Input
            value={pt.notes || ''}
            onChange={e => set({ notes: e.target.value })}
            placeholder="Any additional condition for the supplier"
            className="mt-1"
            data-testid="payment-notes-input"
          />
        </div>
      )}

      {/* Auto summary preview — single clean line, no heading */}
      {summary && (
        <div className="text-sm font-semibold text-slate-800 bg-blue-50 border border-blue-100 px-3 py-2 rounded-md" data-testid="payment-terms-summary">
          Payment Terms: {summary}
        </div>
      )}
    </div>
  );
};

export default PaymentTermsConfig;
