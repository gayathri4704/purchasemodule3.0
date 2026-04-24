import React, { useMemo, useState } from 'react';
import { useERP } from '../context/ERPContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Pencil, Trash, Star } from '@phosphor-icons/react';
import { toast } from 'sonner';

const EMPTY = {
  vendorId: '', productId: '',
  // Auto-filled from product
  modelNumber: '', make: '', hsnCode: '', gstPercentage: '', unit: 'Piece', warranty: '',
  // Vendor-specific
  vendorItemName: '', vendorSku: '',
  vendorPrice: '', leadTimeDays: '', minimumOrderQty: '',
  paymentTerms: 'Credit', creditDays: '30',
  lastPurchaseRate: '',
  validFrom: '', validTo: '',
  preferredVendor: false,
  status: 'Active',
  availabilityStatus: 'In Stock'
};

export const VendorMapping = () => {
  const { data, addVendorProductMapping, updateVendorProductMapping, deleteVendorProductMapping } = useERP();
  const [isOpen, setIsOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [productFilter, setProductFilter] = useState('All');
  const [formData, setFormData] = useState(EMPTY);

  const activeProducts = (data.products || []).filter(p => p.isActive !== false);
  const activeVendors = (data.vendors || []).filter(v => v.isActive !== false);

  const handleProductSelect = (productId) => {
    const product = data.products.find(p => p.id === productId);
    if (!product) return;
    setFormData(prev => ({
      ...prev,
      productId,
      modelNumber: product.modelNumber || '',
      make: product.brand || product.make || '',
      hsnCode: prev.hsnCode || product.hsnCode || '',
      gstPercentage: prev.gstPercentage !== '' ? prev.gstPercentage : (product.gstPercentage ?? ''),
      unit: prev.unit || product.unit || 'Piece',
      warranty: prev.warranty || product.warranty || ''
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      vendorPrice: Number(formData.vendorPrice) || 0,
      leadTimeDays: Number(formData.leadTimeDays) || 0,
      minimumOrderQty: Number(formData.minimumOrderQty) || 1,
      gstPercentage: formData.gstPercentage === '' ? null : Number(formData.gstPercentage),
      lastPurchaseRate: formData.lastPurchaseRate === '' ? null : Number(formData.lastPurchaseRate),
      preferredVendor: !!formData.preferredVendor
    };
    if (editingMapping) {
      updateVendorProductMapping(editingMapping.id, payload);
      toast.success('Mapping updated');
    } else {
      addVendorProductMapping(payload);
      toast.success('Mapping added');
    }
    setIsOpen(false);
    setEditingMapping(null);
    setFormData(EMPTY);
  };

  const handleEdit = (mapping) => {
    setEditingMapping(mapping);
    setFormData({ ...EMPTY, ...mapping });
    setIsOpen(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this mapping?')) {
      deleteVendorProductMapping(id);
      toast.success('Mapping deleted');
    }
  };

  const togglePreferred = (mapping) => {
    updateVendorProductMapping(mapping.id, { preferredVendor: !mapping.preferredVendor });
  };

  const toggleStatus = (mapping) => {
    updateVendorProductMapping(mapping.id, { status: mapping.status === 'Active' ? 'Inactive' : 'Active' });
  };

  const filtered = useMemo(() => {
    return (data.vendorProductMappings || []).filter(m => {
      if (statusFilter !== 'All' && (m.status || 'Active') !== statusFilter) return false;
      if (vendorFilter !== 'All' && m.vendorId !== vendorFilter) return false;
      if (productFilter !== 'All' && m.productId !== productFilter) return false;
      return true;
    });
  }, [data.vendorProductMappings, statusFilter, vendorFilter, productFilter]);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Vendor Product Mapping
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage vendor-specific product details, preferred vendors and active status.</p>
        </div>
        <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) { setEditingMapping(null); setFormData(EMPTY); } }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl" data-testid="add-mapping-button">
              <Plus size={20} className="mr-2" weight="regular" />
              Add Mapping
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingMapping ? 'Edit Vendor-Product Mapping' : 'Add Vendor-Product Mapping'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-5" data-testid="mapping-form">

              {/* Vendor + Product */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Vendor *</Label>
                  <Select value={formData.vendorId} onValueChange={(v) => setFormData(p => ({ ...p, vendorId: v }))}>
                    <SelectTrigger data-testid="vendor-select"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                    <SelectContent>
                      {activeVendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Product *</Label>
                  <Select value={formData.productId} onValueChange={handleProductSelect}>
                    <SelectTrigger data-testid="product-select"><SelectValue placeholder="Select product" /></SelectTrigger>
                    <SelectContent>
                      {activeProducts.map(pr => (
                        <SelectItem key={pr.id} value={pr.id}>
                          {pr.name} — {pr.brand || pr.make} : {pr.modelNumber}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Auto-filled from Product */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Auto-filled from Product (override allowed)</div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label>Make / Brand</Label>
                    <Input value={formData.make} onChange={e => setFormData(p => ({ ...p, make: e.target.value }))} className="bg-white" data-testid="map-make" />
                  </div>
                  <div>
                    <Label>Model Number</Label>
                    <Input value={formData.modelNumber} onChange={e => setFormData(p => ({ ...p, modelNumber: e.target.value }))} className="bg-white" data-testid="map-model" />
                  </div>
                  <div>
                    <Label>HSN Code</Label>
                    <Input value={formData.hsnCode} onChange={e => setFormData(p => ({ ...p, hsnCode: e.target.value }))} className="bg-white" />
                  </div>
                  <div>
                    <Label>GST %</Label>
                    <Input type="number" value={formData.gstPercentage} onChange={e => setFormData(p => ({ ...p, gstPercentage: e.target.value }))} className="bg-white" />
                  </div>
                  <div>
                    <Label>Unit</Label>
                    <Input value={formData.unit} onChange={e => setFormData(p => ({ ...p, unit: e.target.value }))} className="bg-white" />
                  </div>
                  <div>
                    <Label>Warranty</Label>
                    <Input value={formData.warranty} onChange={e => setFormData(p => ({ ...p, warranty: e.target.value }))} placeholder="e.g. 1 year" className="bg-white" />
                  </div>
                </div>
              </div>

              {/* Vendor-specific */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Vendor Item Name</Label>
                  <Input value={formData.vendorItemName} onChange={e => setFormData(p => ({ ...p, vendorItemName: e.target.value }))} placeholder="As per vendor catalog" data-testid="map-vendor-item-name" />
                </div>
                <div>
                  <Label>Vendor SKU</Label>
                  <Input value={formData.vendorSku} onChange={e => setFormData(p => ({ ...p, vendorSku: e.target.value }))} data-testid="map-vendor-sku" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Vendor Price *</Label>
                  <Input type="number" required value={formData.vendorPrice} onChange={e => setFormData(p => ({ ...p, vendorPrice: e.target.value }))} data-testid="vendor-price-input" />
                </div>
                <div>
                  <Label>Lead Time (days) *</Label>
                  <Input type="number" required value={formData.leadTimeDays} onChange={e => setFormData(p => ({ ...p, leadTimeDays: e.target.value }))} />
                </div>
                <div>
                  <Label>MOQ *</Label>
                  <Input type="number" required value={formData.minimumOrderQty} onChange={e => setFormData(p => ({ ...p, minimumOrderQty: e.target.value }))} />
                </div>
                <div>
                  <Label>Last Purchase Rate</Label>
                  <Input type="number" value={formData.lastPurchaseRate} onChange={e => setFormData(p => ({ ...p, lastPurchaseRate: e.target.value }))} placeholder="₹" />
                </div>
                <div>
                  <Label>Payment Terms</Label>
                  <Select value={formData.paymentTerms} onValueChange={v => setFormData(p => ({ ...p, paymentTerms: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['Advance', 'Credit', 'Hybrid'].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Credit Days</Label>
                  <Input type="number" value={formData.creditDays} onChange={e => setFormData(p => ({ ...p, creditDays: e.target.value }))} />
                </div>
                <div>
                  <Label>Valid From</Label>
                  <Input type="date" value={formData.validFrom} onChange={e => setFormData(p => ({ ...p, validFrom: e.target.value }))} />
                </div>
                <div>
                  <Label>Valid To</Label>
                  <Input type="date" value={formData.validTo} onChange={e => setFormData(p => ({ ...p, validTo: e.target.value }))} />
                </div>
                <div>
                  <Label>Availability</Label>
                  <Select value={formData.availabilityStatus} onValueChange={v => setFormData(p => ({ ...p, availabilityStatus: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['In Stock', 'Limited', 'On Demand', 'Out of Stock'].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.preferredVendor} onChange={e => setFormData(p => ({ ...p, preferredVendor: e.target.checked }))} className="w-4 h-4 accent-amber-500" data-testid="map-preferred-checkbox" />
                  <span className="text-sm font-semibold text-slate-700 flex items-center gap-1">
                    <Star size={14} weight="fill" className="text-amber-500" /> Preferred Vendor for this Product
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.status === 'Active'} onChange={e => setFormData(p => ({ ...p, status: e.target.checked ? 'Active' : 'Inactive' }))} className="w-4 h-4 accent-emerald-500" data-testid="map-active-checkbox" />
                  <span className="text-sm font-semibold text-slate-700">Active</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700" data-testid="mapping-submit-button">
                  {editingMapping ? 'Update' : 'Add'} Mapping
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger data-testid="filter-status"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            {['All', 'Active', 'Inactive'].map(s => <SelectItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger><SelectValue placeholder="Vendor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Vendors</SelectItem>
            {data.vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={productFilter} onValueChange={setProductFilter}>
          <SelectTrigger><SelectValue placeholder="Product" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Products</SelectItem>
            {data.products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-slate-100 rounded-xl overflow-x-auto">
        <table className="w-full" data-testid="mapping-table">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Vendor</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Product</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Make / Model</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">SKU</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">HSN / GST</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Price</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Lead</th>
              <th className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Pref</th>
              <th className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Status</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan="10" className="text-center text-sm text-slate-500 py-12">No mappings match the current filters.</td></tr>
            ) : filtered.map((m, idx) => {
              const vendor = data.vendors.find(v => v.id === m.vendorId);
              const product = data.products.find(p => p.id === m.productId);
              const status = m.status || 'Active';
              return (
                <tr key={m.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} data-testid={`mapping-row-${m.id}`}>
                  <td className="py-3 px-4 text-sm text-slate-900 font-medium">{vendor?.name || 'N/A'}</td>
                  <td className="py-3 px-4 text-sm text-slate-700">{product?.name || 'N/A'}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{(m.make || product?.brand || '—')} : {m.modelNumber || product?.modelNumber || '—'}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{m.vendorSku || '—'}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{m.hsnCode || product?.hsnCode || '—'} / {(m.gstPercentage ?? product?.gstPercentage ?? 0)}%</td>
                  <td className="py-3 px-4 text-sm text-slate-900 font-semibold text-right">₹{Number(m.vendorPrice || 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-sm text-slate-600 text-right">{m.leadTimeDays || 0}d</td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => togglePreferred(m)} className="p-1 rounded hover:bg-amber-50" data-testid={`pref-toggle-${m.id}`}>
                      <Star size={18} weight={m.preferredVendor ? 'fill' : 'regular'} className={m.preferredVendor ? 'text-amber-500' : 'text-slate-300'} />
                    </button>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => toggleStatus(m)} className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`} data-testid={`status-toggle-${m.id}`}>
                      {status}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => handleEdit(m)} className="p-2 hover:bg-slate-100 rounded-lg" data-testid={`edit-mapping-${m.id}`}>
                        <Pencil size={16} className="text-slate-600" />
                      </button>
                      <button onClick={() => handleDelete(m.id)} className="p-2 hover:bg-red-50 rounded-lg" data-testid={`delete-mapping-${m.id}`}>
                        <Trash size={16} className="text-red-600" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
