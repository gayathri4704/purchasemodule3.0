import React, { useEffect, useMemo } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Plus, X, Warning, CheckCircle } from '@phosphor-icons/react';
import { computeDueDate } from '../context/ERPContext';

const PAYMENT_TYPES = ['Payment with Slots', 'Credit', 'Hybrid'];
const HYBRID_PRESETS = [
  { id: '25/75', label: '25% advance + 75% balance', advance: 25 },
  { id: '50/50', label: '50% advance + 50% balance', advance: 50 },
  { id: '50+credit', label: '50% advance + balance on credit', advance: 50, hasCredit: true }
];
const CREDIT_DAY_OPTIONS = ['30', '45', 'Custom'];

const round2 = (v) => Math.round(v * 100) / 100;

export const PaymentTermsConfig = ({ value, onChange, totalAmount = 0, poDate, dataTestId = 'payment-terms-config' }) => {
  const pt = value || { paymentType: 'Payment with Slots', slots: [{ label: 'Advance', amount: '', dueDate: '', narration: '' }] };

  const set = (patch) => onChange({ ...pt, ...patch });

  // ── Slots maths
  const slots = pt.slots || [];
  const slotTotal = slots.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
  const slotDiff = round2((Number(totalAmount) || 0) - slotTotal);
  const slotsBalanced = totalAmount > 0 && Math.abs(slotDiff) < 0.01;
  const slotsOver = totalAmount > 0 && slotDiff < -0.01;

  // ── Credit due date auto-calc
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

  // ── Hybrid maths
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

  // ── Type switch — initialize sensible defaults
  const switchType = (newType) => {
    if (newType === pt.paymentType) return;
    if (newType === 'Payment with Slots') {
      onChange({
        paymentType: newType,
        slots: [{ label: 'Advance', amount: '', dueDate: '', narration: '' }],
        notes: pt.notes || ''
      });
    } else if (newType === 'Credit') {
      onChange({
        paymentType: newType,
        creditDays: '30',
        customCreditDays: '',
        dueDate: '',
        notes: pt.notes || ''
      });
    } else {
      // Hybrid
      onChange({
        paymentType: newType,
        preset: '50/50',
        advancePercent: 50,
        creditDays: '',
        customCreditDays: '',
        notes: pt.notes || ''
      });
    }
  };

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

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4" data-testid={dataTestId}>
      <div className="grid md:grid-cols-3 gap-4">
        <div>
          <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Payment Type *</Label>
          <Select value={pt.paymentType || ''} onValueChange={switchType}>
            <SelectTrigger className="mt-1" data-testid="payment-type-select"><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>
              {PAYMENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="md:col-span-2">
          <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notes / Conditions</Label>
          <Input
            value={pt.notes || ''}
            onChange={e => set({ notes: e.target.value })}
            placeholder="e.g. Subject to delivery acceptance; balance after install"
            className="mt-1"
            data-testid="payment-notes-input"
          />
        </div>
      </div>

      {/* PAYMENT WITH SLOTS */}
      {pt.paymentType === 'Payment with Slots' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-600">Slots</span>
            <span className="text-xs text-slate-500">Total of all slots must equal PO total ₹{Number(totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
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
              <span>Allocated: ₹{slotTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / ₹{Number(totalAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              <span className="flex items-center gap-1">
                {slotsBalanced ? (<><CheckCircle size={14} weight="fill" /> Balanced</>)
                  : slotsOver ? (<><Warning size={14} weight="fill" /> Over by ₹{Math.abs(slotDiff).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</>)
                  : (<><Warning size={14} weight="fill" /> ₹{slotDiff.toLocaleString('en-IN', { maximumFractionDigits: 2 })} remaining</>)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* CREDIT */}
      {pt.paymentType === 'Credit' && (
        <div className="grid md:grid-cols-3 gap-4">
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
            <Label className="text-xs font-semibold text-slate-500">Due Date (auto)</Label>
            <Input type="date" value={pt.dueDate || creditDueDate} onChange={e => set({ dueDate: e.target.value })} className="mt-1 bg-slate-100" data-testid="credit-due-date" />
          </div>
        </div>
      )}

      {/* HYBRID */}
      {pt.paymentType === 'Hybrid' && (
        <div className="space-y-3">
          <div>
            <Label className="text-xs font-semibold text-slate-500">Preset *</Label>
            <div className="grid md:grid-cols-3 gap-2 mt-1">
              {HYBRID_PRESETS.map(p => (
                <button
                  key={p.id} type="button"
                  onClick={() => set({ preset: p.id, advancePercent: p.advance, creditDays: p.hasCredit ? (pt.creditDays || '30') : '' })}
                  className={`px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${pt.preset === p.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                  data-testid={`hybrid-preset-${p.id}`}
                >{p.label}</button>
              ))}
            </div>
          </div>
          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-500">Advance %</Label>
              <Input type="number" min="0" max="100" value={pt.advancePercent ?? ''} onChange={e => set({ advancePercent: Number(e.target.value), preset: 'custom' })} className="mt-1" data-testid="hybrid-advance-pct" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Advance Amount</Label>
              <Input value={`₹${hybridAdvAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`} readOnly className="mt-1 bg-slate-100" data-testid="hybrid-advance-amt" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Balance Amount</Label>
              <Input value={`₹${hybridBalAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`} readOnly className="mt-1 bg-slate-100" data-testid="hybrid-balance-amt" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Credit Days on Balance</Label>
              <Input type="number" min="0" value={pt.creditDays || ''} onChange={e => set({ creditDays: e.target.value })} className="mt-1" placeholder="0 = on dispatch" data-testid="hybrid-credit-days" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentTermsConfig;
