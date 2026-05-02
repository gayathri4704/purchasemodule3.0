import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../context/ERPContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  Plus, Trash, ShoppingCart, FloppyDisk, GitFork, Eye,
  ArrowLeft, MagnifyingGlass, X, FileText, GitMerge,
  CheckSquare, Square, ArrowsOut, PencilSimple, Printer, EnvelopeSimple
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PODetailView } from '../components/PODetailView';
import { SendPODialog } from '../components/SendPODialog';

// ─── Status tab config ────────────────────────────────────────────────────────
const STATUS_TABS = [
  { key: 'All',      label: 'All',       activeColor: 'bg-blue-600 text-white',        icon: '📋' },
  { key: 'Draft',    label: 'Draft',     activeColor: 'bg-amber-100 text-amber-800',   icon: '📝' },
  { key: 'Pending',  label: 'Pending',   activeColor: 'bg-blue-100 text-blue-800',     icon: '⏳' },
  { key: 'Complete', label: 'Complete',  activeColor: 'bg-green-100 text-green-800',   icon: '✅' },
  { key: 'Merged',   label: 'Merged',    activeColor: 'bg-purple-100 text-purple-800', icon: '🔗' },
  { key: 'Canceled', label: 'Canceled',  activeColor: 'bg-red-100 text-red-800',       icon: '❌' },
];

const STATUS_BADGE = {
  Draft:    'bg-amber-100 text-amber-700',
  Pending:  'bg-blue-100 text-blue-700',
  Open:     'bg-blue-100 text-blue-700',
  'Partially PO Generated': 'bg-indigo-100 text-indigo-700',
  Complete: 'bg-green-100 text-green-800',
  Completed:'bg-green-100 text-green-800',
  Merged:   'bg-purple-100 text-purple-700',
  Canceled: 'bg-red-100 text-red-700',
  Cancelled:'bg-red-100 text-red-700',
};

// Maps a tab key to the set of PR statuses that should display under it.
const TAB_STATUS_MAP = {
  Draft:    new Set(['Draft']),
  Pending:  new Set(['Pending', 'Open', 'Partially PO Generated']),
  Complete: new Set(['Complete', 'Completed']),
  Merged:   new Set(['Merged']),
  Canceled: new Set(['Canceled', 'Cancelled']),
};

// ─── PR Preview Modal ─────────────────────────────────────────────────────────
const PRPreviewModal = ({ pr, onClose, data }) => {
  if (!pr) return null;
  const billing  = data.companyLocations.find(l => l.id === pr.billingLocationId);
  const shipping = data.companyLocations.find(l => l.id === pr.shippingLocationId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
              Preview — {pr.prNumber || 'PR Preview'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Vendor: {pr.vendorName}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X size={20} className="text-slate-600" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Vendor Location</p>
              <p className="text-slate-900 font-medium">
                {pr.vendorLocation ? `${pr.vendorLocation.city}, ${pr.vendorLocation.state}` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Items</p>
              <p className="text-slate-900 font-medium">{pr.items?.length || 0} item(s)</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Bill To</p>
              <p className="text-slate-900">{billing?.name || '—'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Ship To</p>
              <p className="text-slate-900">{shipping?.name || '—'}</p>
            </div>
          </div>

          <table className="w-full text-sm border border-slate-100 rounded-xl overflow-hidden">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-2 px-3">Product</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-2 px-3">HSN</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-400 py-2 px-3">Qty</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-400 py-2 px-3">Rate</th>
                <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-400 py-2 px-3">Amount</th>
              </tr>
            </thead>
            <tbody>
              {pr.items?.map((item, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="py-2 px-3 font-medium text-slate-900">{item.productName}</td>
                  <td className="py-2 px-3 text-slate-500">{item.hsnCode || '—'}</td>
                  <td className="py-2 px-3 text-right">{item.quantity}</td>
                  <td className="py-2 px-3 text-right">₹{item.rate?.toLocaleString('en-IN')}</td>
                  <td className="py-2 px-3 text-right font-semibold">₹{(item.quantity * item.rate).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-between items-center pt-2 border-t border-slate-100">
            <span className="text-sm font-bold text-slate-900">Total (incl. GST)</span>
            <span className="text-lg font-bold text-blue-600">₹{pr.totalAmount?.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
export const PurchaseRequest = () => {
  const {
    data,
    addPurchaseRequest,
    addPurchaseRequests,
    mergePurchaseRequests,
    convertPRtoPos,
    updatePurchaseRequest,
    deletePurchaseRequest
  } = useERP();
  const erp = useERP();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const statusFromUrl = searchParams.get('status');
  const getValidStatusTab = (status) => STATUS_TABS.some(tab => tab.key === status) ? status : 'All';

  // Page mode: 'list' | 'form' | 'detail'
  const [pageMode, setPageMode] = useState('list');

  // ── List view state ───────────────────────────────────────────────────────
  const [activeTab, setActiveTab]   = useState(() => getValidStatusTab(statusFromUrl));
  const [searchTerm, setSearchTerm] = useState('');
  const [detailPR, setDetailPR]     = useState(null);   // PR shown in full detail view
  const [selectedPRIds, setSelectedPRIds] = useState([]);

  // ── Send dialog state (for PR detail view) ────────────────────────────────
  const [sendDialogType, setSendDialogType] = useState(null);
  const [isSendOpen, setIsSendOpen] = useState(false);
  const [sendQueue, setSendQueue] = useState([]);
  const [deptChecks, setDeptChecks] = useState({ vendor: false, accounts: false, warehouse: false });

  useEffect(() => {
    setActiveTab(getValidStatusTab(statusFromUrl));
    setSelectedPRIds([]);
    setDetailPR(null);
    setPageMode('list');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFromUrl]);

  // ── Partial-PO generator state (used in detail view) ─────────────────────
  const [itemSelection, setItemSelection] = useState({}); // { [itemId]: { selected: bool, qty: number } }

  // ── Form: editing / loaded-draft tracking ────────────────────────────────
  const [editingPRId, setEditingPRId] = useState(null);
  const [loadedDraftIds, setLoadedDraftIds] = useState([]);

  // ── Form: address state ───────────────────────────────────────────────────
  const [billingLocationId,  setBillingLocationId]  = useState('');
  const [shippingLocationId, setShippingLocationId] = useState('');

  // Payment Terms (flows from PR → PO → Tracker)

  // ── Form: inline row state ────────────────────────────────────────────────
  const emptyRow = {
    productId: '', brand: '',
    vendorLocationKey: '',
    quantity: '', rate: '', discount: ''
  };
  const [row, setRow] = useState(emptyRow);

  // ── Derived data for inline row ───────────────────────────────────────────
  const rowProduct = useMemo(() => {
    if (!row.productId) return null;
    return data.products.find(p => p.id === row.productId) || null;
  }, [row.productId, data.products]);

  const rowBrands = useMemo(() => {
    if (!rowProduct) return [];
    return [rowProduct.brand || rowProduct.make].filter(Boolean);
  }, [rowProduct]);

  const rowVendorLocations = useMemo(() => {
    if (!row.productId || !row.brand) return [];
    const product = data.products.find(p => p.id === row.productId);
    if (!product) return [];
    {
      const normalize = (value) => String(value || '').trim().toLowerCase();
      const brandMappings = (data.vendorBrandMappings || []).filter(m =>
        normalize(m.brand) === normalize(row.brand) && (m.status || 'Active') !== 'Inactive'
      );
      const productMappings = (data.vendorProductMappings || []).filter(m =>
        ((m.productId && m.productId === product.id) || m.modelNumber === product.modelNumber)
        && (m.status || 'Active') !== 'Inactive'
      );
      const list = [];

      brandMappings.forEach(brandMapping => {
        const vendor = data.vendors.find(v => v.id === brandMapping.vendorId);
        if (!vendor || vendor.isActive === false) return;

        const mapping = productMappings.find(m => m.vendorId === vendor.id);
        const mappingPrice = mapping?.vendorPrice ?? mapping?.rate ?? '';
        const availability = mapping?.availabilityStatus || (mapping ? 'In Stock' : 'Not Mapped');
        const hasExactProduct = !!mapping && availability !== 'Out of Stock';
        const availableQuantity = mapping?.availableQuantity === null || mapping?.availableQuantity === undefined || mapping?.availableQuantity === ''
          ? null
          : Number(mapping.availableQuantity);
        const priceLabel = mapping
          ? `Rs ${Number(mappingPrice || 0).toLocaleString('en-IN')}`
          : 'price required';
        const availabilityLabel = availableQuantity !== null
          ? `${availability} / ${availableQuantity} qty`
          : availability;

        (vendor.locations || []).forEach(loc => {
          list.push({
            key: `${vendor.id}:${loc.id}`,
            label: `${mapping?.preferredVendor ? '* ' : ''}${vendor.name} - ${loc.city} | ${hasExactProduct ? 'Exact product' : 'Brand alternate'} | ${priceLabel} | ${availabilityLabel}`,
            vendorId: vendor.id,
            vendorName: vendor.name,
            locationId: loc.id,
            vendorLocation: loc,
            vendorPrice: mappingPrice || '',
            leadTimeDays: mapping?.leadTimeDays || 0,
            minimumOrderQty: mapping?.minimumOrderQty || mapping?.quantity || 1,
            preferredVendor: !!mapping?.preferredVendor,
            exactProduct: hasExactProduct,
            availabilityStatus: availability,
            availableQuantity,
            brandMappingId: brandMapping.id,
            productMappingId: mapping?.id || '',
            mappingHsn: mapping?.hsnCode || product.hsnCode,
            mappingGst: mapping?.gstPercentage ?? product.gstPercentage,
            mappingUnit: mapping?.unit || product.unit || 'Piece',
            mappingMake: mapping?.make || product.brand,
            mappingModel: mapping?.modelNumber || product.modelNumber,
            mappingSku: mapping?.vendorSku || '',
            mappingWarranty: mapping?.warranty || product.warranty || '',
            mappingPaymentTerms: mapping?.paymentTerms || brandMapping.paymentTerms || '',
            mappingCreditDays: mapping?.creditDays || brandMapping.creditDays || ''
          });
        });
      });

      list.sort((a, b) => {
        if (a.exactProduct !== b.exactProduct) return a.exactProduct ? -1 : 1;
        if (a.preferredVendor !== b.preferredVendor) return a.preferredVendor ? -1 : 1;
        const pa = Number(a.vendorPrice) || Number.MAX_SAFE_INTEGER;
        const pb = Number(b.vendorPrice) || Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
        return (Number(a.leadTimeDays) || 0) - (Number(b.leadTimeDays) || 0);
      });

      return list;
    }
    // Match mappings by productId OR (legacy) modelNumber. Filter inactive mappings.
    const mappings = data.vendorProductMappings.filter(m =>
      ((m.productId && m.productId === product.id) || m.modelNumber === product.modelNumber)
      && (m.status || 'Active') !== 'Inactive'
    );
    const list = [];
    mappings.forEach(mapping => {
      const vendor = data.vendors.find(v => v.id === mapping.vendorId);
      if (!vendor || vendor.isActive === false) return;
      (vendor.locations || []).forEach(loc => {
        list.push({
          key: `${vendor.id}:${loc.id}`,
          label: `${mapping.preferredVendor ? '★ ' : ''}${vendor.name} — ${loc.city}  ·  ₹${Number(mapping.vendorPrice || 0).toLocaleString('en-IN')}  ·  ${mapping.leadTimeDays || 0}d`,
          vendorId: vendor.id,
          vendorName: vendor.name,
          locationId: loc.id,
          vendorLocation: loc,
          vendorPrice: mapping.vendorPrice,
          leadTimeDays: mapping.leadTimeDays,
          minimumOrderQty: mapping.minimumOrderQty,
          preferredVendor: !!mapping.preferredVendor,
          // Mapping-level overrides for auto-fill
          mappingHsn: mapping.hsnCode || product.hsnCode,
          mappingGst: mapping.gstPercentage ?? product.gstPercentage,
          mappingUnit: mapping.unit || product.unit || 'Piece',
          mappingMake: mapping.make || product.brand,
          mappingModel: mapping.modelNumber || product.modelNumber,
          mappingSku: mapping.vendorSku || '',
          mappingWarranty: mapping.warranty || product.warranty || '',
          mappingPaymentTerms: mapping.paymentTerms || '',
          mappingCreditDays: mapping.creditDays || ''
        });
      });
    });
    // Sort: preferred first → cheapest → shortest lead time
    list.sort((a, b) => {
      if (a.preferredVendor !== b.preferredVendor) return a.preferredVendor ? -1 : 1;
      const pa = Number(a.vendorPrice) || 0, pb = Number(b.vendorPrice) || 0;
      if (pa !== pb) return pa - pb;
      return (Number(a.leadTimeDays) || 0) - (Number(b.leadTimeDays) || 0);
    });
    return list;
  }, [row.productId, row.brand, data.products, data.vendorBrandMappings, data.vendorProductMappings, data.vendors]);

  // Auto-amount calculation
  const rowAmount = useMemo(() => {
    const qty  = Number(row.quantity) || 0;
    const rate = Number(row.rate)     || 0;
    const disc = Number(row.discount) || 0;
    if (!qty || !rate) return 0;
    return (qty * rate) * (1 - disc / 100);
  }, [row.quantity, row.rate, row.discount]);

  const handleRowChange = (field, value) => {
    setRow(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'productId') {
        const selectedProduct = data.products.find(p => p.id === value);
        next.brand = selectedProduct?.brand || selectedProduct?.make || '';
        next.vendorLocationKey = '';
        next.rate = '';
        next.discount = '';
      }
      if (field === 'brand') {
        next.vendorLocationKey = '';
        next.rate = '';
      }
      if (field === 'vendorLocationKey') {
        const vl = rowVendorLocations.find(x => x.key === value);
        if (vl) next.rate = String(vl.vendorPrice);
      }
      return next;
    });
  };

  // ── Selection grid state ──────────────────────────────────────────────────
  const [selectionGrid, setSelectionGrid] = useState([]);
  const [showSplitView, setShowSplitView] = useState(false);
  const [splitPreviewGroup, setSplitPreviewGroup] = useState(null);

  // ── Reset form ────────────────────────────────────────────────────────────
  const resetForm = () => {
    setBillingLocationId(''); setShippingLocationId('');
    setRow(emptyRow);
    setSelectionGrid([]); setShowSplitView(false); setSplitPreviewGroup(null);
    setEditingPRId(null); setLoadedDraftIds([]);
  };

  // ── Save a single selection-grid row as its own Draft PR ─────────────────
  const handleSaveItemAsDraft = (itemId) => {
    const item = selectionGrid.find(i => i.id === itemId);
    if (!item) return;
    const singleGroup = {
      vendorId: item.vendorId, vendorName: item.vendorName,
      vendorLocation: item.vendorLocation, vendorLocationId: item.vendorLocationId,
      billingLocationId: item.billingLocationId, billingLocationName: item.billingLocationName,
      shippingLocationId: item.shippingLocationId, shippingLocationName: item.shippingLocationName,
      items: [item]
    };
    const poData = buildPOData(singleGroup);
    addPurchaseRequest({
      status: 'Draft',
      billingLocationId: item.billingLocationId,
      shippingLocationId: item.shippingLocationId,
      items: [item],
      groups: [poData],
      totalAmount: poData.totalAmount,
      totalItems: 1,
      poCount: 1
    });
    removeFromSelection(itemId);
    toast.success(`"${item.productName}" saved as Draft PR`);
  };

  // ── Open a PR in the form for editing ────────────────────────────────────
  const handleEditPR = (pr) => {
    resetForm();
    setBillingLocationId(pr.billingLocationId || '');
    setShippingLocationId(pr.shippingLocationId || '');
    setSelectionGrid((pr.items || []).map(item => ({
      ...item,
      id: Date.now().toString() + Math.random().toString(36).slice(2)
    })));
    setEditingPRId(pr.id);
    setPageMode('form');
  };

  // ── Add row to selection grid ─────────────────────────────────────────────
  const addToSelection = () => {
    if (!billingLocationId || !shippingLocationId) {
      toast.error('Please select billing and shipping address first');
      return;
    }
    if (!row.productId || !row.brand || !row.vendorLocationKey || !row.quantity || !row.rate) {
      toast.error('Please fill all fields in the row (Product, Brand, Vendor, Qty, Rate)');
      return;
    }

    const [vendorId, locationId] = row.vendorLocationKey.split(':');
    const product   = data.products.find(p => p.id === row.productId);
    const vendor    = data.vendors.find(v => v.id === vendorId);
    const vlEntry   = rowVendorLocations.find(x => x.key === row.vendorLocationKey);
    const vendorLoc = vlEntry?.vendorLocation;
    const billing   = data.companyLocations.find(l => l.id === billingLocationId);
    const shipping  = data.companyLocations.find(l => l.id === shippingLocationId);
    const requestedQty = Number(row.quantity);

    if (vlEntry?.availabilityStatus === 'Out of Stock') {
      toast.error('Selected vendor is out of stock for this product. Choose another suggested vendor.');
      return;
    }
    if (vlEntry?.availableQuantity !== null && vlEntry?.availableQuantity !== undefined && requestedQty > Number(vlEntry.availableQuantity)) {
      toast.error(`Only ${vlEntry.availableQuantity} unit(s) available from this vendor. Reduce quantity or split across another vendor.`);
      return;
    }

    const item = {
      id: Date.now().toString(),
      productId: product.id, productName: product.name,
      modelNumber: vlEntry?.mappingModel || product.modelNumber,
      brand: vlEntry?.mappingMake || row.brand,
      unit: vlEntry?.mappingUnit || product.unit || 'Piece',
      hsnCode: vlEntry?.mappingHsn || product.hsnCode,
      gstPercentage: vlEntry?.mappingGst ?? product.gstPercentage,
      vendorSku: vlEntry?.mappingSku || '',
      warranty: vlEntry?.mappingWarranty || product.warranty || '',
      vendorId, vendorName: vendor.name,
      vendorLocation: vendorLoc, vendorLocationId: locationId,
      quantity: requestedQty,
      requested_qty: requestedQty,
      po_generated_qty: 0,
      pending_qty: requestedQty,
      item_status: 'Pending',
      rate: Number(row.rate),
      discount: Number(row.discount) || 0,
      billingLocationId, billingLocationName: billing.name,
      shippingLocationId, shippingLocationName: shipping.name,
      leadTimeDays: vlEntry?.leadTimeDays,
      exactProductMapping: !!vlEntry?.exactProduct,
      availabilityStatus: vlEntry?.availabilityStatus || 'Not Mapped',
      availableQuantity: vlEntry?.availableQuantity,
      brandMappingId: vlEntry?.brandMappingId || '',
      productMappingId: vlEntry?.productMappingId || '',
    };

    setSelectionGrid(prev => [...prev, item]);
    setRow(emptyRow);
    toast.success('Item added to selection grid');
  };

  const removeFromSelection = (id) => {
    setSelectionGrid(prev => {
      const next = prev.filter(item => item.id !== id);
      if (next.length === 0) setShowSplitView(false);
      return next;
    });
  };

  // ── Grouping helpers ──────────────────────────────────────────────────────
  const groupedItems = useMemo(() => {
    const grouped = {};
    selectionGrid.forEach(item => {
      const key = `${item.vendorId}_${item.vendorLocationId}_${item.billingLocationId}_${item.shippingLocationId}`;
      if (!grouped[key]) {
        grouped[key] = {
          vendorId: item.vendorId, vendorName: item.vendorName,
          vendorLocation: item.vendorLocation, vendorLocationId: item.vendorLocationId,
          billingLocationId: item.billingLocationId, billingLocationName: item.billingLocationName,
          shippingLocationId: item.shippingLocationId, shippingLocationName: item.shippingLocationName,
          items: []
        };
      }
      grouped[key].items.push(item);
    });
    return grouped;
  }, [selectionGrid]);

  const buildPOData = (group) => {
    const items = group.items.map(item => ({
      productId: item.productId, productName: item.productName, brand: item.brand,
      modelNumber: item.modelNumber, unit: item.unit,
      quantity: item.quantity, rate: item.rate,
      discount: item.discount || 0,
      amount: item.quantity * item.rate * (1 - (item.discount || 0) / 100),
      hsnCode: item.hsnCode, gstPercentage: item.gstPercentage,
      exactProductMapping: item.exactProductMapping,
      availabilityStatus: item.availabilityStatus,
      brandMappingId: item.brandMappingId,
      productMappingId: item.productMappingId
    }));
    const subtotal   = items.reduce((s, i) => s + i.amount, 0);
    const totalQty   = items.reduce((s, i) => s + i.quantity, 0);
    const tax        = items.reduce((s, i) => s + (i.amount * i.gstPercentage / 100), 0);
    return {
      vendorId: group.vendorId, vendorName: group.vendorName,
      vendorLocation: group.vendorLocation, vendorLocationId: group.vendorLocationId,
      billingLocationId: group.billingLocationId, shippingLocationId: group.shippingLocationId,
      items, totalQuantity: totalQty, subtotal, tax, totalAmount: subtotal + tax
    };
  };

  // ── Mark loaded Draft PRs as Pending now that they've been acted on ────────
  const promoteLoadedDrafts = (draftIds) => {
    if (!draftIds || draftIds.length === 0) return;
    draftIds.forEach(id => {
      updatePurchaseRequest(id, { status: 'Pending' });
    });
  };

  // ── Generate single combined PR / Draft ───────────────────────────────────
  const handleGeneratePR = (isDraft = false) => {
    if (selectionGrid.length === 0) { toast.error('No items in selection grid'); return; }
    const groups      = Object.values(groupedItems).map(g => buildPOData(g));
    const totalAmount = groups.reduce((s, g) => s + g.totalAmount, 0);

    if (editingPRId) {
      // Edit mode: update the existing PR
      updatePurchaseRequest(editingPRId, {
        status: isDraft ? 'Draft' : 'Pending',
        billingLocationId, shippingLocationId,
        items: selectionGrid, groups,
        totalAmount, totalItems: selectionGrid.length, poCount: groups.length
      });
      promoteLoadedDrafts(loadedDraftIds);
      toast.success(`Purchase Request updated`);
    } else {
      // Create mode: new PR
      const newPR = addPurchaseRequest({
        status: isDraft ? 'Draft' : 'Pending',
        billingLocationId, shippingLocationId,
        items: selectionGrid, groups,
        totalAmount, totalItems: selectionGrid.length, poCount: groups.length
      });
      promoteLoadedDrafts(loadedDraftIds);
      toast.success(isDraft ? `Saved as Draft (${newPR?.prNumber})` : 'Purchase Request generated');
    }
    resetForm();
    setPageMode('list');
  };

  // ── Generate split PRs — one PR per vendor group ──────────────────────────
  const handleGenerateSplitPRs = () => {
    if (selectionGrid.length === 0) { toast.error('No items in selection grid'); return; }
    const groups = Object.values(groupedItems);
    if (groups.length === 0) { toast.error('No groups to split'); return; }

    const prsToCreate = groups.map(group => {
      const basePOData = buildPOData(group);
      return {
        status: 'Pending',
        billingLocationId: group.billingLocationId,
        shippingLocationId: group.shippingLocationId,
        items: group.items,
        groups: [basePOData],
        totalAmount: basePOData.totalAmount,
        totalItems: group.items.length,
        poCount: 1
      };
    });

    const created = addPurchaseRequests(prsToCreate);
    promoteLoadedDrafts(loadedDraftIds);
    toast.success(`${created.length} Purchase Request(s) generated (${created.map(p => p.prNumber).join(', ')})`);
    resetForm();
    setPageMode('list');
  };

  // ── PR List computed ──────────────────────────────────────────────────────
  const allPRs = useMemo(() => data.purchaseRequests || [], [data.purchaseRequests]);

  const filteredPRs = useMemo(() => {
    let list = activeTab === 'All' ? allPRs : allPRs.filter(pr => (TAB_STATUS_MAP[activeTab] || new Set([activeTab])).has(pr.status));
    if (searchTerm) {
      list = list.filter(pr =>
        (pr.prNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pr.status   || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return list;
  }, [allPRs, activeTab, searchTerm]);

  const tabCount = (key) => key === 'All' ? allPRs.length : allPRs.filter(pr => (TAB_STATUS_MAP[key] || new Set([key])).has(pr.status)).length;

  // ── Selection helpers ─────────────────────────────────────────────────────
  const togglePRSelect = (id) => {
    setSelectedPRIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const selectableIds = filteredPRs
      .filter(pr => !['Merged', 'Canceled'].includes(pr.status))
      .map(pr => pr.id);
    const allSelected = selectableIds.every(id => selectedPRIds.includes(id));
    setSelectedPRIds(allSelected ? [] : selectableIds);
  };

  const selectedPRs = useMemo(() =>
    allPRs.filter(pr => selectedPRIds.includes(pr.id)),
    [allPRs, selectedPRIds]
  );

  const selectedAreDrafts = selectedPRs.length > 0 && selectedPRs.every(pr => pr.status === 'Draft');
  const selectedCanMerge  = selectedPRs.length >= 2 && selectedPRs.every(pr => !['Merged', 'Canceled', 'Complete'].includes(pr.status));

  // ── Load selected Draft PRs into the form's selection grid ────────────────
  const loadDraftsToForm = () => {
    const draftPRs = selectedPRs.filter(pr => pr.status === 'Draft');
    if (draftPRs.length === 0) { toast.error('Select Draft PRs to load'); return; }
    const allItems = draftPRs.flatMap(pr => (pr.items || []).map((item, idx) => ({
      ...item,
      id: Date.now().toString() + Math.random().toString(36).slice(2)
    })));
    const firstPR = draftPRs[0];
    const draftIds = draftPRs.map(p => p.id);
    resetForm();
    setLoadedDraftIds(draftIds);  // set AFTER resetForm clears it
    setBillingLocationId(firstPR.billingLocationId || '');
    setShippingLocationId(firstPR.shippingLocationId || '');
    setSelectionGrid(allItems);
    setSelectedPRIds([]);
    setPageMode('form');
    toast.success(`Loaded ${allItems.length} item(s) from ${draftPRs.length} Draft PR(s) — review and generate`);
  };

  // ── Merge selected PRs ────────────────────────────────────────────────────
  const handleMerge = () => {
    if (!selectedCanMerge) { toast.error('Select 2 or more PRs to merge'); return; }
    if (!window.confirm(`Merge ${selectedPRIds.length} selected PRs into one new PR? The original PRs will be marked as Merged.`)) return;
    const merged = mergePurchaseRequests(selectedPRIds);
    if (merged) {
      toast.success(`Merged into ${merged.prNumber}`);
      setSelectedPRIds([]);
    }
  };

  // ── Convert PR to POs ─────────────────────────────────────────────────────
  const handleConvertToPos = (prId) => {
    const pr = allPRs.find(p => p.id === prId);
    if (!pr) return;
    if (!window.confirm(`Convert "${pr.prNumber || 'this Draft PR'}" to Purchase Order(s)? ${pr.groups?.length || 0} PO(s) will be created.`)) return;
    const pos = convertPRtoPos(prId);
    if (pos && pos.length > 0) {
      toast.success(`${pos.length} PO(s) created: ${pos.map(p => p.poNumber).join(', ')}`);
      navigate('/purchase-orders');
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // ── LIST VIEW ─────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  if (pageMode === 'list') {
    const selectableInView = filteredPRs.filter(pr => !['Merged', 'Canceled'].includes(pr.status));
    const allVisibleSelected = selectableInView.length > 0 && selectableInView.every(pr => selectedPRIds.includes(pr.id));

    return (
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Purchase Requests
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Bulk action buttons */}
            {selectedPRIds.length > 0 && (
              <>
                {selectedAreDrafts && (
                  <Button
                    onClick={loadDraftsToForm}
                    variant="outline"
                    className="h-8 text-xs border-amber-300 text-amber-700 hover:bg-amber-50"
                  >
                    <ArrowsOut size={14} className="mr-1.5" />
                    Load to Generator ({selectedPRIds.length})
                  </Button>
                )}
                {selectedCanMerge && (
                  <Button
                    onClick={handleMerge}
                    variant="outline"
                    className="h-8 text-xs border-purple-300 text-purple-700 hover:bg-purple-50"
                  >
                    <GitMerge size={14} className="mr-1.5" />
                    Merge Selected ({selectedPRIds.length})
                  </Button>
                )}
                <Button
                  onClick={() => setSelectedPRIds([])}
                  variant="outline"
                  className="h-8 text-xs border-slate-200 text-slate-500"
                >
                  Clear Selection
                </Button>
              </>
            )}
            <Button
              onClick={() => { resetForm(); setPageMode('form'); }}
              className="bg-blue-600 hover:bg-blue-700"
              data-testid="new-pr-button"
            >
              <Plus size={18} className="mr-2" />
              New Purchase Request
            </Button>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {STATUS_TABS.map(tab => {
            const isActive = activeTab === tab.key;
            const activeClass = isActive
              ? tab.activeColor + ' border-transparent shadow-sm font-semibold'
              : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:text-slate-700';
            return (
              <button
                key={tab.key}
                onClick={() => { setActiveTab(tab.key); setSelectedPRIds([]); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${activeClass}`}
                data-testid={`tab-${tab.key.toLowerCase()}`}
              >
                <span>{tab.icon}</span>
                {tab.label}
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>
                  {tabCount(tab.key)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative max-w-sm mb-4">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by PR number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
            data-testid="pr-search-input"
          />
        </div>

        {/* Table */}
        <div className="bg-white border border-slate-100 rounded-xl overflow-hidden" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <table className="w-full" data-testid="pr-table">
            <thead className="bg-slate-50">
              <tr>
                {/* Select-all checkbox */}
                <th className="py-3 px-4 w-10" style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <button
                    onClick={toggleSelectAll}
                    className="text-slate-400 hover:text-slate-700 transition-colors"
                    title="Select / Deselect all"
                  >
                    {allVisibleSelected
                      ? <CheckSquare size={16} weight="fill" className="text-blue-600" />
                      : <Square size={16} />}
                  </button>
                </th>
                {['PR Number', 'PR Date', 'Items', 'POs', 'Status', 'Total Amount', 'Actions'].map((h, i) => (
                  <th
                    key={h}
                    className={`text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-4 ${i >= 2 && i <= 3 ? 'text-right' : i === 5 ? 'text-right' : i === 6 ? 'text-right' : 'text-left'}`}
                    style={{ borderBottom: '1px solid #F1F5F9' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPRs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-slate-100">
                        <FileText size={24} className="text-slate-300" />
                      </div>
                      <p className="text-sm font-medium text-slate-400">
                        {allPRs.length === 0
                          ? 'No purchase requests yet. Click "New Purchase Request" to create one.'
                          : 'No requests match your filter.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPRs.map((pr, idx) => {
                  const isMergedOrCanceled = ['Merged', 'Canceled'].includes(pr.status);
                  const isSelected = selectedPRIds.includes(pr.id);
                  return (
                    <tr
                      key={pr.id}
                      className={`data-row transition-colors ${isSelected ? 'bg-blue-50' : ''} ${isMergedOrCanceled ? 'opacity-50' : ''}`}
                      style={{
                        background: isSelected ? '#EFF6FF' : idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA',
                        borderBottom: '1px solid #F8FAFC'
                      }}
                      data-testid={`pr-row-${pr.id}`}
                    >
                      {/* Row checkbox */}
                      <td className="py-3.5 px-4">
                        {!isMergedOrCanceled && (
                          <button
                            onClick={() => togglePRSelect(pr.id)}
                            className="text-slate-400 hover:text-blue-600 transition-colors"
                          >
                            {isSelected
                              ? <CheckSquare size={16} weight="fill" className="text-blue-600" />
                              : <Square size={16} />}
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-semibold text-slate-900">
                        {pr.prNumber}
                      </td>
                      <td className="py-3.5 px-4 text-sm text-slate-500">{pr.prDate}</td>
                      <td className="py-3.5 px-4 text-sm text-right text-slate-700">{pr.totalItems}</td>
                      <td className="py-3.5 px-4 text-sm text-right text-slate-700">{pr.poCount}</td>
                      <td className="py-3.5 px-4">
                        <span className={`badge ${STATUS_BADGE[pr.status] || 'bg-slate-100 text-slate-600'}`}>
                          {pr.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-sm font-bold text-right text-slate-900">
                        ₹{pr.totalAmount?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex justify-end gap-1 items-center">
                          {/* Preview — full PO-style document view */}
                          <button
                            onClick={() => { setDetailPR(pr); setPageMode('detail'); }}
                            className="p-1.5 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Preview PR"
                          >
                            <Eye size={15} className="text-blue-500" />
                          </button>

                          {/* Edit — loads PR back into form */}
                          {!['Complete', 'Merged', 'Canceled'].includes(pr.status) && (
                            <button
                              onClick={() => handleEditPR(pr)}
                              className="p-1.5 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Edit PR"
                            >
                              <PencilSimple size={15} className="text-amber-500" />
                            </button>
                          )}

                          {/* Convert to PO — for Pending and Draft PRs */}
                          {(pr.status === 'Pending' || pr.status === 'Draft') && (
                            <button
                              onClick={() => handleConvertToPos(pr.id)}
                              className="px-2 py-1 text-xs font-semibold rounded-lg bg-green-50 text-green-700 hover:bg-green-100 transition-colors"
                              title="Convert to PO"
                            >
                              → PO
                            </button>
                          )}

                          {(pr.status === 'Draft' || pr.status === 'Pending') && (
                            <button
                              onClick={() => updatePurchaseRequest(pr.id, { status: 'Canceled' })}
                              className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                              title="Cancel"
                            >
                              <X size={15} className="text-red-400" />
                            </button>
                          )}
                          {!['Complete', 'Merged'].includes(pr.status) && (
                            <button
                              onClick={() => { if (window.confirm('Delete this purchase request?')) { deletePurchaseRequest(pr.id); toast.success('Deleted'); } }}
                              className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash size={15} className="text-red-500" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ── DETAIL VIEW — full PO-style document for a single PR ─────────────────
  // ─────────────────────────────────────────────────────────────────────────
  if (pageMode === 'detail' && detailPR) {
    // Use first group's vendor info to drive PODetailView
    const firstGroup = detailPR.groups?.[0] || {};
    const vendor = data.vendors.find(v => v.id === firstGroup.vendorId) ||
      { name: firstGroup.vendorName || '—', locations: [firstGroup.vendorLocation || {}] };
    const billingLoc = data.companyLocations.find(l => l.id === detailPR.billingLocationId) ||
      { name: '—', address: '', city: '', pincode: '', state: '', stateCode: '', gstin: '', email: '' };
    const shippingLoc = data.companyLocations.find(l => l.id === detailPR.shippingLocationId) ||
      { name: '—', address: '', city: '', pincode: '', email: '' };
    // Transform PR → PO-shaped object for PODetailView
    const poShape = {
      ...firstGroup,
      poNumber: detailPR.prNumber,
      poDate: detailPR.prDate,
      status: detailPR.status,
      items: firstGroup.items || detailPR.items || [],
      subtotal: firstGroup.subtotal || 0,
      tax: firstGroup.tax || 0,
      totalAmount: detailPR.totalAmount || firstGroup.totalAmount || 0,
      vendorLocation: firstGroup.vendorLocation || vendor.locations?.[0] || {}
    };

    return (
      <div className="p-8">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setPageMode('list'); setDetailPR(null); }}
              className="p-2 rounded-full hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft size={20} className="text-slate-600" />
            </button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
                {detailPR.prNumber}
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">Purchase Request — {detailPR.status}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <Printer size={16} />
              Print
            </button>
            {!['Complete', 'Merged', 'Canceled'].includes(detailPR.status) && (
              <button
                onClick={() => handleEditPR(detailPR)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-200 text-sm font-medium text-amber-700 hover:bg-amber-50 transition-colors"
              >
                <PencilSimple size={16} />
                Edit
              </button>
            )}
          </div>
        </div>

        {/* PO-style document */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          {/* Document title bar */}
          <div className="bg-slate-800 text-white px-8 py-4 flex justify-between items-center">
            <span className="text-lg font-bold tracking-wide">PURCHASE REQUEST</span>
            <span className="text-sm text-slate-300">{detailPR.prNumber} · {detailPR.prDate}</span>
          </div>
          <PODetailView
            po={poShape}
            vendor={vendor}
            billingLocation={billingLoc}
            shippingLocation={shippingLoc}
          />
        </div>

        {/* Multi-group info (if more than one group) */}
        {(detailPR.groups || []).length > 1 && (
          <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-sm text-amber-700 font-medium">
              This PR spans {detailPR.groups.length} vendor groups. Showing the first group above.
              Converting to PO will create one PO per group.
            </p>
          </div>
        )}

        {/* OPERATIONAL ITEMS PANEL — partial PO generation */}
        {!['Cancelled', 'Canceled', 'Merged', 'Completed', 'Complete'].includes(detailPR.status) && (
          <div className="mt-6 bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="partial-po-panel">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-600">Item-level Status & Partial PO Generation</h3>
                <p className="text-xs text-slate-500 mt-0.5">Tick items, enter Current PO Qty, then generate POs grouped by Vendor + Billing + Shipping.</p>
              </div>
              <span className={`text-xs font-bold uppercase px-3 py-1 rounded-full ${STATUS_BADGE[detailPR.status] || 'bg-slate-200 text-slate-700'}`}>{detailPR.status}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-center w-10">Pick</th>
                    <th className="py-2 px-3 text-left">Product</th>
                    <th className="py-2 px-3 text-left">Vendor</th>
                    <th className="py-2 px-3 text-right">Req</th>
                    <th className="py-2 px-3 text-right">Already PO'd</th>
                    <th className="py-2 px-3 text-right">Pending</th>
                    <th className="py-2 px-3 text-right">Current PO Qty</th>
                    <th className="py-2 px-3 text-center">Item Status</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailPR.items || []).map((it, idx) => {
                    const iid = it.id ?? it.productId;
                    const reqQty = Number(it.requested_qty ?? it.quantity) || 0;
                    const gen = Number(it.po_generated_qty) || 0;
                    const pending = Math.max(0, reqQty - gen);
                    const isCancelled = it.item_status === 'Cancelled';
                    const isDone = it.item_status === 'PO Generated' || (gen >= reqQty && reqQty > 0);
                    const sel = itemSelection[iid] || { selected: false, qty: '' };
                    const itemStatus = it.item_status || (isDone ? 'PO Generated' : (gen > 0 ? 'Partially PO Generated' : 'Pending'));
                    const statusColor =
                      itemStatus === 'PO Generated' ? 'bg-green-100 text-green-700' :
                      itemStatus === 'Partially PO Generated' ? 'bg-indigo-100 text-indigo-700' :
                      itemStatus === 'Cancelled' ? 'bg-red-100 text-red-700' :
                      'bg-slate-100 text-slate-600';
                    return (
                      <tr key={iid || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'} data-testid={`pr-item-row-${iid || idx}`}>
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!sel.selected}
                            disabled={isCancelled || isDone || pending <= 0}
                            onChange={e => {
                              const s = e.target.checked;
                              setItemSelection(p => ({ ...p, [iid]: { selected: s, qty: s ? (p[iid]?.qty || pending) : '' } }));
                            }}
                            className="w-4 h-4 accent-blue-600"
                            data-testid={`pr-item-pick-${iid || idx}`}
                          />
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-800">{it.productName}</div>
                          <div className="text-[11px] text-slate-500">{it.brand}: {it.modelNumber}</div>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{it.vendorName} <span className="text-slate-400">— {it.vendorLocation?.city || ''}</span></td>
                        <td className="py-2 px-3 text-right text-slate-700">{reqQty}</td>
                        <td className="py-2 px-3 text-right text-slate-700">{gen}</td>
                        <td className="py-2 px-3 text-right font-semibold text-slate-900">{pending}</td>
                        <td className="py-2 px-3 text-right">
                          <Input
                            type="number"
                            min="0"
                            max={pending}
                            value={sel.qty}
                            onChange={e => {
                              let q = e.target.value === '' ? '' : Math.max(0, Math.min(pending, Number(e.target.value)));
                              setItemSelection(p => ({ ...p, [iid]: { selected: q !== '' && Number(q) > 0, qty: q } }));
                            }}
                            disabled={isCancelled || isDone || pending <= 0}
                            className="h-8 text-right w-24 ml-auto"
                            data-testid={`pr-item-qty-${iid || idx}`}
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusColor}`}>{itemStatus}</span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {!isCancelled && !isDone && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Cancel "${it.productName}" line? This cannot be undone.`)) {
                                  erp.cancelPRItem(detailPR.id, iid);
                                  toast.success('Item cancelled');
                                }
                              }}
                              className="text-[10px] font-bold uppercase text-red-600 hover:underline"
                              data-testid={`pr-item-cancel-${iid || idx}`}
                            >Cancel</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-col gap-3">
              {(() => {
                const selectedCount = Object.values(itemSelection).filter(s => s.selected && Number(s.qty) > 0).length;
                const hasSelection = selectedCount > 0;
                const selectedTotal = (detailPR.items || []).reduce((s, it) => {
                  const iid = it.id ?? it.productId;
                  const sel = itemSelection[iid];
                  if (!sel?.selected) return s;
                  const q = Number(sel.qty) || 0;
                  return s + q * Number(it.rate || 0) * (1 - (it.discount || 0) / 100) * (1 + (it.gstPercentage || 0) / 100);
                }, 0);
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-slate-500">
                        Selected: <span className="font-semibold text-slate-700">{selectedCount}</span> item(s)
                        {hasSelection && (
                          <> · Total <span className="font-semibold text-slate-700">₹{selectedTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span></>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                      <span className="text-xs text-slate-500">Payment details will be handled in Purchase Tracker.</span>
                      <Button
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                        disabled={!hasSelection}
                        onClick={() => {
                          const selections = Object.entries(itemSelection)
                            .filter(([, s]) => s.selected && Number(s.qty) > 0)
                            .map(([itemId, s]) => ({ itemId, currentPOQty: Number(s.qty) }));
                          if (selections.length === 0) {
                            toast.error('Select at least one item with Current PO Qty > 0');
                            return;
                          }
                          const newPOs = erp.addPartialPOFromPRItems(detailPR.id, selections, null);
                          if (newPOs.length === 0) {
                            toast.error('No POs generated — check selections and pending quantities');
                            return;
                          }
                          toast.success(`${newPOs.length} PO(s) generated: ${newPOs.map(p => p.poNumber).join(', ')}`);
                          setItemSelection({});
                          // Refresh detailPR with updated data
                          const refreshed = (data.purchaseRequests || []).find(p => p.id === detailPR.id);
                          if (refreshed) setDetailPR(refreshed);
                        }}
                        data-testid="generate-partial-po-btn"
                      >
                        <FileText size={16} className="mr-2" weight="fill" />
                        Generate PO from Selected
                      </Button>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Source POs already created */}
            {(detailPR.generatedPOs || []).length > 0 && (
              <div className="border-t border-slate-200 px-6 py-4 bg-white">
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500 mb-2">POs generated from this PR</div>
                <div className="flex flex-wrap gap-2">
                  {detailPR.generatedPOs.map(po => (
                    <span key={po.id} className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full">
                      {po.poNumber} · {po.vendorName} · ₹{Number(po.totalAmount || 0).toLocaleString('en-IN')}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ── FORM VIEW ─────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  const groupCount = Object.keys(groupedItems).length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-7">
        <button
          onClick={() => { resetForm(); setPageMode('list'); }}
          className="p-2 rounded-full hover:bg-slate-100 transition-colors"
          data-testid="back-to-pr-list"
        >
          <ArrowLeft size={20} className="text-slate-600" />
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
          {editingPRId
            ? `Edit PR: ${allPRs.find(p => p.id === editingPRId)?.prNumber || ''}`
            : 'New Purchase Request'}
        </h1>
      </div>

      {/* Address Details */}
      <div className="bg-white border border-slate-100 rounded-xl p-6 mb-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Address Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Billing Address *</Label>
            <Select value={billingLocationId} onValueChange={setBillingLocationId}>
              <SelectTrigger data-testid="billing-location-select">
                <SelectValue placeholder="Select billing address" />
              </SelectTrigger>
              <SelectContent>
                {data.companyLocations.map(loc => (
                  <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Shipping Address *</Label>
            <Select value={shippingLocationId} onValueChange={setShippingLocationId}>
              <SelectTrigger data-testid="shipping-location-select">
                <SelectValue placeholder="Select shipping address" />
              </SelectTrigger>
              <SelectContent>
                {data.companyLocations.map(loc => (
                  <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Payment Terms are configured at the time of PO generation in the PR detail page. */}

      {/* Product Information — inline row table */}
      <div className="bg-white border border-slate-100 rounded-xl mb-5 overflow-hidden" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <div className="px-6 pt-5 pb-3 border-b border-slate-50">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Product Information</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[170px]">Product</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[120px]">Brand</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[190px]">Vendor — Location</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[100px]">HSN Code</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[70px]">Unit</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[60px]">GST %</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[80px]">Qty</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[100px]">Rate (₹)</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[80px]">Disc %</th>
                <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 min-w-[100px]">Amount (₹)</th>
                <th className="py-3 px-3 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {/* Input row */}
              <tr className="border-b border-slate-50 bg-blue-50/30">
                {/* Product */}
                <td className="px-3 py-2.5">
                  <Select value={row.productId} onValueChange={v => handleRowChange('productId', v)}>
                    <SelectTrigger className="h-8 text-sm" data-testid="select-product">
                      <SelectValue placeholder="Select…" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.products.filter(p => p.isActive !== false).map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>

                {/* Brand */}
                <td className="px-3 py-2.5">
                  <Select value={row.brand} onValueChange={v => handleRowChange('brand', v)} disabled={!row.productId}>
                    <SelectTrigger className="h-8 text-sm" data-testid="select-brand">
                      <SelectValue placeholder={row.productId ? 'Select…' : '—'} />
                    </SelectTrigger>
                    <SelectContent>
                      {rowBrands.map(b => (
                        <SelectItem key={b} value={b}>{b}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>

                {/* Vendor */}
                <td className="px-3 py-2.5">
                  <Select value={row.vendorLocationKey} onValueChange={v => handleRowChange('vendorLocationKey', v)} disabled={!row.brand}>
                    <SelectTrigger className="h-8 text-sm" data-testid="select-vendor">
                      <SelectValue placeholder={row.brand ? 'Select vendor…' : '—'} />
                    </SelectTrigger>
                    <SelectContent>
                      {rowVendorLocations.length === 0 && row.brand ? (
                        <SelectItem value="__none__" disabled>No brand-mapped vendors found</SelectItem>
                      ) : (
                        rowVendorLocations.map(vl => (
                          <SelectItem key={vl.key} value={vl.key} disabled={vl.availabilityStatus === 'Out of Stock'}>{vl.label}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </td>

                {/* HSN Code — auto-fetched read-only */}
                <td className="px-3 py-2.5">
                  <div className="h-8 px-3 flex items-center rounded-lg text-sm text-slate-600 font-mono"
                    style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    {rowProduct?.hsnCode || '—'}
                  </div>
                </td>

                {/* Unit / PER — auto-fetched read-only */}
                <td className="px-3 py-2.5">
                  <div className="h-8 px-3 flex items-center rounded-lg text-sm text-slate-600"
                    style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    {rowProduct?.unit || '—'}
                  </div>
                </td>

                {/* GST % — auto-fetched read-only */}
                <td className="px-3 py-2.5">
                  <div className="h-8 px-3 flex items-center rounded-lg text-sm text-slate-600"
                    style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    {rowProduct ? `${rowProduct.gstPercentage}%` : '—'}
                  </div>
                </td>

                {/* Qty */}
                <td className="px-3 py-2.5">
                  <Input
                    type="number"
                    value={row.quantity}
                    onChange={e => handleRowChange('quantity', e.target.value)}
                    placeholder="0"
                    className="h-8 text-sm"
                    disabled={!row.vendorLocationKey}
                    data-testid="quantity-input"
                  />
                </td>

                {/* Rate */}
                <td className="px-3 py-2.5">
                  <Input
                    type="number"
                    value={row.rate}
                    onChange={e => handleRowChange('rate', e.target.value)}
                    placeholder="0.00"
                    className="h-8 text-sm"
                    disabled={!row.vendorLocationKey}
                    data-testid="rate-input"
                  />
                </td>

                {/* Discount */}
                <td className="px-3 py-2.5">
                  <Input
                    type="number"
                    value={row.discount}
                    onChange={e => handleRowChange('discount', e.target.value)}
                    placeholder="0"
                    className="h-8 text-sm"
                    disabled={!row.vendorLocationKey}
                    data-testid="discount-input"
                  />
                </td>

                {/* Amount (read-only) */}
                <td className="px-3 py-2.5">
                  <div className="h-8 px-3 flex items-center rounded-lg text-sm font-semibold text-slate-700"
                    style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    {rowAmount > 0 ? `₹${rowAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}
                  </div>
                </td>

                {/* Add button */}
                <td className="px-3 py-2.5">
                  <button
                    onClick={addToSelection}
                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-sm"
                    data-testid="add-to-selection-button"
                    title="Add to grid"
                  >
                    <Plus size={16} weight="bold" />
                  </button>
                </td>
              </tr>

              {/* Lead time hint */}
              {row.vendorLocationKey && (() => {
                const vl = rowVendorLocations.find(x => x.key === row.vendorLocationKey);
                return vl ? (
                  <tr>
                    <td colSpan="11" className="px-3 py-1.5 bg-blue-50/40">
                      <p className="text-xs text-blue-600">
                        Validation: <strong>{vl.exactProduct ? 'Exact product available' : 'Brand-approved alternate'}</strong>
                        {vl.availableQuantity !== null && vl.availableQuantity !== undefined ? <> | Available: <strong>{vl.availableQuantity}</strong></> : null}
                        <br />
                        Lead Time: <strong>{vl.leadTimeDays} days</strong>
                        {vl.minimumOrderQty ? <> · Min Order: <strong>{vl.minimumOrderQty}</strong></> : null}
                        {rowProduct?.modelNumber ? <> · Model: <strong>{rowProduct.modelNumber}</strong></> : null}
                      </p>
                    </td>
                  </tr>
                ) : null;
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selection Grid */}
      <div className="bg-white border border-slate-100 rounded-xl mb-5 overflow-hidden" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        {/* Header row */}
        <div className="px-6 py-4 border-b border-slate-50 flex justify-between items-center flex-wrap gap-3">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Selection Grid
            {selectionGrid.length > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold normal-case tracking-normal">
                {selectionGrid.length} item{selectionGrid.length > 1 ? 's' : ''}
              </span>
            )}
          </h2>
          {selectionGrid.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                onClick={() => setShowSplitView(v => !v)}
                variant="outline"
                className={`h-8 text-xs border-purple-200 text-purple-700 hover:bg-purple-50 ${showSplitView ? 'bg-purple-50' : ''}`}
                data-testid="split-view-button"
              >
                <GitFork size={15} className="mr-1.5" />
                {showSplitView ? 'Hide Split' : 'Split View'}
              </Button>
              {showSplitView && groupCount > 1 ? (
                <Button
                  onClick={handleGenerateSplitPRs}
                  className="h-8 text-xs bg-indigo-600 hover:bg-indigo-700"
                  data-testid="generate-split-prs-button"
                >
                  <GitFork size={15} className="mr-1.5" />
                  Generate {groupCount} Split PRs
                </Button>
              ) : (
                <Button
                  onClick={() => handleGeneratePR(false)}
                  className="h-8 text-xs bg-purple-600 hover:bg-purple-700"
                  data-testid="generate-pr-button"
                >
                  <ShoppingCart size={15} className="mr-1.5" />
                  Generate Purchase Request
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Split View Panel */}
        {showSplitView && selectionGrid.length > 0 && (
          <div className="p-5 border-b border-slate-100 bg-purple-50">
            <p className="text-xs font-bold uppercase tracking-wider text-purple-700 mb-1">
              Split Preview — {groupCount} PR(s) will be generated
            </p>
            <p className="text-xs text-purple-500 mb-3">
              Each card below becomes its own Purchase Request with a sequential PR number.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(groupedItems).map(([key, group], idx) => {
                const poData = buildPOData(group);
                return (
                  <div key={key} className="bg-white border border-purple-200 rounded-xl p-4 shadow-sm" data-testid={`split-group-${idx}`}>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-purple-600">
                        PR {idx + 1} of {groupCount}
                      </span>
                      <button
                        onClick={() => setSplitPreviewGroup({ ...poData, vendorName: group.vendorName })}
                        className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-purple-700 bg-purple-100 hover:bg-purple-200 rounded-lg transition-colors"
                        data-testid={`preview-split-group-${idx}`}
                      >
                        <Eye size={12} />Preview
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{group.vendorName}</p>
                    {group.vendorLocation && (
                      <p className="text-xs text-slate-500">{group.vendorLocation.city}, {group.vendorLocation.state}</p>
                    )}
                    <p className="text-xs text-slate-400 mt-0.5">Bill: {group.billingLocationName} · Ship: {group.shippingLocationName}</p>
                    <div className="mt-3 pt-3 border-t border-purple-100">
                      {group.items.map((item, i) => (
                        <div key={i} className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600">{item.productName} ×{item.quantity}</span>
                          <span className="font-semibold text-slate-900">₹{(item.quantity * item.rate * (1 - (item.discount || 0) / 100)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-xs font-bold mt-2 pt-2 border-t border-purple-100">
                        <span>Total (incl. GST)</span>
                        <span className="text-blue-600">₹{poData.totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Grid table */}
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="selection-grid-table">
            <thead className="bg-slate-50">
              <tr>
                {['#', 'Product', 'Brand', 'Vendor — Location', 'HSN', 'Unit', 'GST %', 'Qty', 'Rate', 'Disc %', 'Amount', ''].map((h, i) => (
                  <th
                    key={i}
                    className={`text-xs font-semibold uppercase tracking-wider text-slate-400 py-3 px-3 ${
                      i === 0 ? 'text-center w-10' :
                      i >= 7 && i <= 10 ? 'text-right' :
                      i === 11 ? 'w-10' : 'text-left'
                    }`}
                    style={{ borderBottom: '1px solid #F1F5F9' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {selectionGrid.length === 0 ? (
                <tr>
                  <td colSpan="12" className="text-center py-12">
                    <p className="text-sm text-slate-400">
                      Add items using the Product Information row above.
                    </p>
                  </td>
                </tr>
              ) : (
                selectionGrid.map((item, idx) => {
                  const discAmt = item.quantity * item.rate * (1 - (item.discount || 0) / 100);
                  const gstAmt  = discAmt * (item.gstPercentage || 0) / 100;
                  return (
                    <tr
                      key={item.id}
                      className="data-row"
                      style={{ background: idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA', borderBottom: '1px solid #F8FAFC' }}
                      data-testid={`selection-row-${item.id}`}
                    >
                      {/* Serial # */}
                      <td className="py-3 px-3 text-center text-xs font-bold text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-3 text-sm font-semibold text-slate-900">{item.productName}</td>
                      <td className="py-3 px-3 text-sm text-slate-500">{item.brand}</td>
                      <td className="py-3 px-3 text-sm text-slate-600">
                        {item.vendorName}
                        {item.vendorLocation && (
                          <span className="ml-1 text-slate-400">— {item.vendorLocation.city}</span>
                        )}
                      </td>
                      {/* HSN */}
                      <td className="py-3 px-3 text-xs font-mono text-slate-500">{item.hsnCode || '—'}</td>
                      {/* Unit */}
                      <td className="py-3 px-3 text-xs text-slate-500">{item.unit || '—'}</td>
                      {/* GST % */}
                      <td className="py-3 px-3 text-xs text-right text-slate-500">{item.gstPercentage || 0}%</td>
                      <td className="py-3 px-3 text-sm font-semibold text-right text-slate-900">{item.quantity}</td>
                      <td className="py-3 px-3 text-sm font-semibold text-right text-slate-900">₹{item.rate.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-3 text-sm text-right text-slate-500">{item.discount || 0}%</td>
                      <td className="py-3 px-3 text-sm font-bold text-right text-slate-900">
                        ₹{discAmt.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        <span className="block text-xs font-normal text-slate-400">+₹{gstAmt.toLocaleString('en-IN', { maximumFractionDigits: 0 })} GST</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center gap-1 justify-end">
                          <button
                            onClick={() => handleSaveItemAsDraft(item.id)}
                            className="p-1.5 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Save this item as a Draft PR"
                            data-testid={`save-draft-${item.id}`}
                          >
                            <FloppyDisk size={15} className="text-amber-500" />
                          </button>
                          <button
                            onClick={() => removeFromSelection(item.id)}
                            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                            data-testid={`remove-selection-${item.id}`}
                          >
                            <Trash size={15} className="text-red-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {splitPreviewGroup && (
        <PRPreviewModal
          pr={splitPreviewGroup}
          data={data}
          onClose={() => setSplitPreviewGroup(null)}
        />
      )}
    </div>
  );
};
