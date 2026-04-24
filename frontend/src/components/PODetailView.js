import React from 'react';
import { paymentTermsSummary } from '../context/ERPContext';

const numberToWords = (num) => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const cv = (n) => {
    if (n === 0) return 'Zero';
    if (n < 10) return ones[n];
    if (n < 20) return teens[n - 10];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + cv(n % 100) : '');
    if (n < 100000) return cv(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + cv(n % 1000) : '');
    if (n < 10000000) return cv(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + cv(n % 100000) : '');
    return cv(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + cv(n % 10000000) : '');
  };
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  let s = 'INR ' + cv(rupees);
  if (paise > 0) s += ' and ' + cv(paise) + ' Paise';
  return s + ' Only';
};

const fmt = (v, dp = 2) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });

// Extract first two characters of GSTIN (state code) as a normalized 2-digit string
const stateCodeFromGstin = (gstin) => (gstin || '').toString().trim().substring(0, 2);

export const PODetailView = ({ po, vendor, billingLocation, shippingLocation }) => {
  if (!po || !vendor || !billingLocation || !shippingLocation) return null;

  const vendorLocation = po.vendorLocation || (vendor.locations && vendor.locations[0]) || {};

  // IGST when vendor's state ≠ buyer's billing state
  const buyerCode = stateCodeFromGstin(billingLocation.gstin) || (billingLocation.stateCode || '').toString().padStart(2, '0');
  const vendorCode = stateCodeFromGstin(vendor.gstNumber) || (vendorLocation.stateCode || '').toString().padStart(2, '0');
  const isIGST = buyerCode && vendorCode && buyerCode !== vendorCode;

  const subtotal = Number(po.subtotal || 0);
  const tax = Number(po.tax || 0);
  const cgst = isIGST ? 0 : tax / 2;
  const sgst = isIGST ? 0 : tax / 2;
  const igst = isIGST ? tax : 0;
  const totalQty = po.totalQuantity || (po.items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);

  const ptSummary = paymentTermsSummary(po.paymentTerms) || vendor.paymentTerms || 'As per agreement';

  return (
    <div className="bg-white text-slate-900" style={{ fontFamily: 'IBM Plex Sans, sans-serif', fontSize: '12.5px' }}>
      {/* TOP BANNER */}
      <div className="border-2 border-slate-900">
        <div className="bg-slate-900 text-white px-4 py-2 flex items-center justify-between">
          <div>
            <div className="text-lg font-extrabold tracking-wide" style={{ fontFamily: 'Chivo, sans-serif' }}>{billingLocation.name}</div>
            <div className="text-[11px] opacity-80">{billingLocation.address}, {billingLocation.city} - {billingLocation.pincode}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-extrabold tracking-widest" style={{ fontFamily: 'Chivo, sans-serif' }}>PURCHASE ORDER</div>
            <div className="text-[11px] opacity-80">JeroByte Format · Original for Recipient</div>
          </div>
        </div>

        {/* HEADER GRID */}
        <div className="grid grid-cols-2">
          {/* Left: Supplier */}
          <div className="border-r border-slate-900 p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Supplier</div>
            <div className="font-bold">{vendor.name}</div>
            {vendorLocation.address && <div>{vendorLocation.address}</div>}
            {(vendorLocation.city || vendorLocation.state || vendorLocation.pincode) && (
              <div>{vendorLocation.city}{vendorLocation.state ? `, ${vendorLocation.state}` : ''}{vendorLocation.pincode ? ` - ${vendorLocation.pincode}` : ''}</div>
            )}
            {vendor.contactPerson && <div>Attn: {vendor.contactPerson}</div>}
            {vendor.mobile && <div>Phone: {vendor.mobile}</div>}
            {vendor.email && <div>Email: {vendor.email}</div>}
            {vendor.gstNumber && <div className="mt-1"><span className="font-semibold">GSTIN/UIN:</span> {vendor.gstNumber}</div>}
            {vendor.pan && <div><span className="font-semibold">PAN:</span> {vendor.pan}</div>}
          </div>
          {/* Right: PO meta */}
          <div className="p-3">
            <div className="grid grid-cols-2 gap-y-1 text-[12px]">
              <div className="font-semibold text-slate-500">PO No.</div>
              <div className="font-bold">{po.poNumber}</div>
              <div className="font-semibold text-slate-500">PO Date</div>
              <div>{po.poDate ? new Date(po.poDate).toLocaleDateString('en-GB') : '—'}</div>
              {(po.source_pr_number || po.prNumber) && (<>
                <div className="font-semibold text-slate-500">Source PR</div>
                <div className="font-mono">{po.source_pr_number || po.prNumber}</div>
              </>)}
              <div className="font-semibold text-slate-500">Dispatched Through</div>
              <div>{po.dispatchedThrough || 'By Road / Surface'}</div>
              <div className="font-semibold text-slate-500">Terms of Delivery</div>
              <div>{po.termsOfDelivery || 'Door delivery within lead time'}</div>
              <div className="font-semibold text-slate-500">Mode/Terms of Payment</div>
              <div className="font-semibold text-slate-700">{ptSummary}</div>
            </div>
          </div>
        </div>

        {/* Bill To / Ship To */}
        <div className="grid grid-cols-2 border-t border-slate-900">
          <div className="border-r border-slate-900 p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Bill To</div>
            <div className="font-bold">{billingLocation.name}</div>
            <div>{billingLocation.address}</div>
            <div>{billingLocation.city} - {billingLocation.pincode}</div>
            <div>State: {billingLocation.state} (Code: {billingLocation.stateCode})</div>
            {billingLocation.gstin && <div><span className="font-semibold">GSTIN/UIN:</span> {billingLocation.gstin}</div>}
            {billingLocation.pan && <div><span className="font-semibold">PAN:</span> {billingLocation.pan}</div>}
            {billingLocation.email && <div>{billingLocation.email}</div>}
          </div>
          <div className="p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1">Ship To</div>
            <div className="font-bold">{shippingLocation.name}</div>
            <div>{shippingLocation.address}</div>
            <div>{shippingLocation.city} - {shippingLocation.pincode}</div>
            <div>State: {shippingLocation.state} (Code: {shippingLocation.stateCode})</div>
            {shippingLocation.gstin && <div><span className="font-semibold">GSTIN/UIN:</span> {shippingLocation.gstin}</div>}
          </div>
        </div>

        {/* ITEMS TABLE */}
        <table className="w-full border-t border-slate-900" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr className="bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <th className="border border-slate-900 px-1.5 py-2 text-center w-10">Sl</th>
              <th className="border border-slate-900 px-1.5 py-2 text-left">Description of Goods / Services</th>
              <th className="border border-slate-900 px-1.5 py-2 text-center w-20">HSN/SAC</th>
              <th className="border border-slate-900 px-1.5 py-2 text-right w-20">Qty</th>
              <th className="border border-slate-900 px-1.5 py-2 text-center w-14">Per</th>
              <th className="border border-slate-900 px-1.5 py-2 text-right w-24">Rate</th>
              <th className="border border-slate-900 px-1.5 py-2 text-right w-16">Disc%</th>
              <th className="border border-slate-900 px-1.5 py-2 text-right w-16">GST%</th>
              <th className="border border-slate-900 px-1.5 py-2 text-right w-28">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {(po.items || []).map((item, idx) => (
              <tr key={idx} className="text-[12px]">
                <td className="border border-slate-900 px-1.5 py-1.5 text-center align-top">{idx + 1}</td>
                <td className="border border-slate-900 px-1.5 py-1.5 align-top">
                  <div className="font-semibold">{item.productName}</div>
                  <div className="text-[11px] text-slate-600">
                    {(item.brand || item.make) ? `${item.brand || item.make} : ${item.modelNumber || '—'}` : (item.modelNumber || '')}
                  </div>
                  {item.warranty && <div className="text-[11px] text-slate-500 italic">Warranty: {item.warranty}</div>}
                </td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-center align-top">{item.hsnCode || '—'}</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right align-top">{Number(item.quantity || 0).toLocaleString('en-IN')}</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-center align-top">{item.unit || 'Nos'}</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right align-top">{fmt(item.rate)}</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right align-top">{Number(item.discount || 0)}%</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right align-top">{Number(item.gstPercentage || 0)}%</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right align-top font-medium">{fmt(item.amount)}</td>
              </tr>
            ))}
            {/* Spacer rows for paper feel — only when items < 5 */}
            {Array.from({ length: Math.max(0, 4 - (po.items || []).length) }).map((_, i) => (
              <tr key={`sp-${i}`} className="text-[12px]"><td colSpan={9} className="border border-slate-200 px-1.5 py-2 text-slate-300">&nbsp;</td></tr>
            ))}
            {/* Subtotal */}
            <tr className="text-[12px] font-semibold">
              <td colSpan={3} className="border border-slate-900 px-1.5 py-1.5 text-right">Sub-total</td>
              <td className="border border-slate-900 px-1.5 py-1.5 text-right">{Number(totalQty).toLocaleString('en-IN')}</td>
              <td colSpan={4} className="border border-slate-900"></td>
              <td className="border border-slate-900 px-1.5 py-1.5 text-right">{fmt(subtotal)}</td>
            </tr>
            {/* Tax rows */}
            {isIGST ? (
              <tr className="text-[12px]">
                <td colSpan={8} className="border border-slate-900 px-1.5 py-1.5 text-right font-semibold">IGST</td>
                <td className="border border-slate-900 px-1.5 py-1.5 text-right">{fmt(igst)}</td>
              </tr>
            ) : (
              <>
                <tr className="text-[12px]">
                  <td colSpan={8} className="border border-slate-900 px-1.5 py-1.5 text-right font-semibold">CGST</td>
                  <td className="border border-slate-900 px-1.5 py-1.5 text-right">{fmt(cgst)}</td>
                </tr>
                <tr className="text-[12px]">
                  <td colSpan={8} className="border border-slate-900 px-1.5 py-1.5 text-right font-semibold">SGST</td>
                  <td className="border border-slate-900 px-1.5 py-1.5 text-right">{fmt(sgst)}</td>
                </tr>
              </>
            )}
            {/* Grand total */}
            <tr className="text-[13px] font-extrabold bg-slate-100">
              <td colSpan={8} className="border border-slate-900 px-1.5 py-2 text-right">Grand Total</td>
              <td className="border border-slate-900 px-1.5 py-2 text-right">₹ {fmt(po.totalAmount)}</td>
            </tr>
          </tbody>
        </table>

        {/* Amount in words */}
        <div className="border-t border-slate-900 p-3 text-[12px]">
          <span className="font-bold uppercase tracking-wider">Amount Chargeable (in words): </span>
          <span className="italic">{numberToWords(po.totalAmount || 0)}</span>
        </div>

        {/* Tax breakup table */}
        {!isIGST && (
          <table className="w-full border-t border-slate-900 text-[11px]" style={{ borderCollapse: 'collapse' }}>
            <thead className="bg-slate-50">
              <tr className="font-bold uppercase tracking-wider text-slate-600">
                <th className="border border-slate-900 px-2 py-1 text-left">HSN/SAC</th>
                <th className="border border-slate-900 px-2 py-1 text-right">Taxable Value</th>
                <th className="border border-slate-900 px-2 py-1 text-right">CGST Rate</th>
                <th className="border border-slate-900 px-2 py-1 text-right">CGST Amt</th>
                <th className="border border-slate-900 px-2 py-1 text-right">SGST Rate</th>
                <th className="border border-slate-900 px-2 py-1 text-right">SGST Amt</th>
                <th className="border border-slate-900 px-2 py-1 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody>
              {Object.values((po.items || []).reduce((acc, it) => {
                const key = `${it.hsnCode || '—'}_${it.gstPercentage || 0}`;
                if (!acc[key]) acc[key] = { hsn: it.hsnCode || '—', rate: Number(it.gstPercentage || 0), taxable: 0 };
                acc[key].taxable += Number(it.amount || 0);
                return acc;
              }, {})).map((g, i) => {
                const tax = g.taxable * g.rate / 100;
                return (
                  <tr key={i}>
                    <td className="border border-slate-900 px-2 py-1">{g.hsn}</td>
                    <td className="border border-slate-900 px-2 py-1 text-right">{fmt(g.taxable)}</td>
                    <td className="border border-slate-900 px-2 py-1 text-right">{(g.rate / 2).toFixed(2)}%</td>
                    <td className="border border-slate-900 px-2 py-1 text-right">{fmt(tax / 2)}</td>
                    <td className="border border-slate-900 px-2 py-1 text-right">{(g.rate / 2).toFixed(2)}%</td>
                    <td className="border border-slate-900 px-2 py-1 text-right">{fmt(tax / 2)}</td>
                    <td className="border border-slate-900 px-2 py-1 text-right font-semibold">{fmt(tax)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Payment schedule lines (slots) */}
        {po.paymentTerms?.paymentType === 'Payment with Slots' && (po.paymentTerms.slots || []).length > 0 && (
          <div className="border-t border-slate-900 p-3 text-[12px]">
            <div className="font-bold uppercase tracking-wider text-slate-600 mb-1">Payment Schedule</div>
            <ol className="list-decimal pl-5 space-y-0.5">
              {po.paymentTerms.slots.map((s, i) => (
                <li key={i}><span className="font-semibold">{s.label || `Slot ${i + 1}`}</span>: ₹{fmt(s.amount)}{s.dueDate ? ` — due ${s.dueDate}` : ''}{s.narration ? ` (${s.narration})` : ''}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Declarations & Signature */}
        <div className="grid grid-cols-2 border-t border-slate-900">
          <div className="border-r border-slate-900 p-3 text-[11px]">
            <div className="font-bold uppercase tracking-wider text-slate-600 mb-1">Declaration</div>
            <p>We declare that this Purchase Order is issued under the prevailing terms agreed with the supplier and reflects accurate quantities, rates and tax positions to the best of our knowledge.</p>
            <div className="mt-3"><span className="font-semibold">Buyer PAN:</span> {billingLocation.pan || '—'}</div>
            {billingLocation.cin && <div><span className="font-semibold">CIN:</span> {billingLocation.cin}</div>}
            {billingLocation.msmeNo && <div><span className="font-semibold">MSME No.:</span> {billingLocation.msmeNo}</div>}
          </div>
          <div className="p-3 text-right text-[12px]">
            <div className="font-semibold mb-12">for {billingLocation.name}</div>
            <div className="border-t border-slate-300 inline-block px-6 pt-1 font-semibold">Authorised Signatory</div>
          </div>
        </div>

        <div className="border-t border-slate-900 px-3 py-1.5 text-[10px] text-center text-slate-500 italic">
          This is a Computer Generated Document — no physical signature required. · E. & O.E.
        </div>
      </div>
    </div>
  );
};
