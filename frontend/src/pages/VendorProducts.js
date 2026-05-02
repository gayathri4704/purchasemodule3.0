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
  vendorId: '',
  brand: '',
  productId: '',
  vendorPrice: '',
  leadTimeDays: '',
  minimumOrderQty: '',
  vendorSku: '',
  availabilityStatus: 'In Stock',
  availableQuantity: '',
  preferredVendor: false,
  status: 'Active'
};

const normalize = (value) => String(value || '').trim().toLowerCase();

export const VendorProducts = () => {
  const {
    data,
    addVendorProductMapping,
    updateVendorProductMapping,
    deleteVendorProductMapping
  } = useERP();

  const [isOpen, setIsOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState(null);
  const [vendorFilter, setVendorFilter] = useState('All');
  const [brandFilter, setBrandFilter] = useState('All');
  const [productFilter, setProductFilter] = useState('All');
  const [formData, setFormData] = useState(EMPTY);

  const activeVendors = (data.vendors || []).filter(vendor => vendor.isActive !== false);
  const activeProducts = (data.products || []).filter(product => product.isActive !== false);
  const activeBrandMappings = (data.vendorBrandMappings || []).filter(mapping => (mapping.status || 'Active') !== 'Inactive');

  const mappedBrandsForVendor = useMemo(() => {
    if (!formData.vendorId) return [];
    return [...new Set(activeBrandMappings
      .filter(mapping => mapping.vendorId === formData.vendorId)
      .map(mapping => mapping.brand)
      .filter(Boolean))];
  }, [activeBrandMappings, formData.vendorId]);

  const productOptions = useMemo(() => {
    if (!formData.brand) return [];
    return activeProducts.filter(product => normalize(product.brand || product.make) === normalize(formData.brand));
  }, [activeProducts, formData.brand]);

  const allMappedBrands = useMemo(() => (
    [...new Set(activeBrandMappings.map(mapping => mapping.brand).filter(Boolean))]
  ), [activeBrandMappings]);

  const filteredMappings = useMemo(() => (
    (data.vendorProductMappings || []).filter(mapping => {
      const product = data.products.find(item => item.id === mapping.productId);
      const brand = mapping.brand || mapping.make || product?.brand || product?.make || '';
      if (vendorFilter !== 'All' && mapping.vendorId !== vendorFilter) return false;
      if (brandFilter !== 'All' && normalize(brand) !== normalize(brandFilter)) return false;
      if (productFilter !== 'All' && mapping.productId !== productFilter) return false;
      return true;
    })
  ), [data.vendorProductMappings, data.products, vendorFilter, brandFilter, productFilter]);

  const resetForm = () => {
    setEditingMapping(null);
    setFormData(EMPTY);
  };

  const handleVendorSelect = (vendorId) => {
    setFormData(prev => ({ ...prev, vendorId, brand: '', productId: '' }));
  };

  const handleBrandSelect = (brand) => {
    setFormData(prev => ({ ...prev, brand, productId: '' }));
  };

  const handleProductSelect = (productId) => {
    const product = data.products.find(item => item.id === productId);
    setFormData(prev => ({
      ...prev,
      productId,
      brand: product?.brand || product?.make || prev.brand
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const product = data.products.find(item => item.id === formData.productId);
    const brandAllowed = activeBrandMappings.some(mapping =>
      mapping.vendorId === formData.vendorId &&
      normalize(mapping.brand) === normalize(formData.brand)
    );

    if (!brandAllowed) {
      toast.error('Map this vendor to the brand before adding vendor product');
      return;
    }

    const duplicate = (data.vendorProductMappings || []).some(mapping =>
      mapping.id !== editingMapping?.id &&
      mapping.vendorId === formData.vendorId &&
      mapping.productId === formData.productId
    );
    if (duplicate) {
      toast.error('This vendor product mapping already exists');
      return;
    }

    const payload = {
      ...formData,
      brand: formData.brand || product?.brand || product?.make || '',
      make: product?.brand || product?.make || formData.brand,
      modelNumber: product?.modelNumber || '',
      hsnCode: product?.hsnCode || '',
      gstPercentage: product?.gstPercentage ?? '',
      unit: product?.unit || 'Piece',
      vendorPrice: Number(formData.vendorPrice) || 0,
      leadTimeDays: Number(formData.leadTimeDays) || 0,
      minimumOrderQty: Number(formData.minimumOrderQty) || 1,
      availableQuantity: formData.availableQuantity === '' ? null : Number(formData.availableQuantity),
      preferredVendor: !!formData.preferredVendor
    };

    if (editingMapping) {
      updateVendorProductMapping(editingMapping.id, payload);
      toast.success('Vendor product mapping updated');
    } else {
      addVendorProductMapping(payload);
      toast.success('Vendor product mapping added');
    }

    setIsOpen(false);
    resetForm();
  };

  const handleEdit = (mapping) => {
    const product = data.products.find(item => item.id === mapping.productId);
    setEditingMapping(mapping);
    setFormData({
      ...EMPTY,
      ...mapping,
      brand: mapping.brand || mapping.make || product?.brand || '',
      vendorPrice: mapping.vendorPrice ?? '',
      leadTimeDays: mapping.leadTimeDays ?? '',
      minimumOrderQty: mapping.minimumOrderQty ?? '',
      availableQuantity: mapping.availableQuantity ?? ''
    });
    setIsOpen(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this vendor product mapping?')) {
      deleteVendorProductMapping(id);
      toast.success('Vendor product mapping deleted');
    }
  };

  const togglePreferred = (mapping) => {
    updateVendorProductMapping(mapping.id, { preferredVendor: !mapping.preferredVendor });
  };

  const toggleStatus = (mapping) => {
    updateVendorProductMapping(mapping.id, { status: (mapping.status || 'Active') === 'Active' ? 'Inactive' : 'Active' });
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Vendor Product
          </h1>
          <p className="text-sm text-slate-600 mt-2">Add products only after the vendor is mapped to the product brand.</p>
        </div>

        <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl" data-testid="add-vendor-product-button">
              <Plus size={20} className="mr-2" weight="regular" />
              Add Vendor Product
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingMapping ? 'Edit Vendor Product' : 'Add Vendor Product'}</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-5" data-testid="vendor-product-form">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Vendor *</Label>
                  <Select value={formData.vendorId} onValueChange={handleVendorSelect} required>
                    <SelectTrigger data-testid="vendor-select"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                    <SelectContent>
                      {activeVendors.map(vendor => (
                        <SelectItem key={vendor.id} value={vendor.id}>{vendor.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Brand *</Label>
                  <Select value={formData.brand} onValueChange={handleBrandSelect} disabled={!formData.vendorId} required>
                    <SelectTrigger data-testid="brand-select">
                      <SelectValue placeholder={formData.vendorId ? 'Select mapped brand' : 'Select vendor first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {mappedBrandsForVendor.length === 0 ? (
                        <SelectItem value="__none__" disabled>No mapped brands for this vendor</SelectItem>
                      ) : mappedBrandsForVendor.map(brand => (
                        <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label>Product *</Label>
                  <Select value={formData.productId} onValueChange={handleProductSelect} disabled={!formData.brand} required>
                    <SelectTrigger data-testid="product-select">
                      <SelectValue placeholder={formData.brand ? 'Select product from mapped brand' : 'Select brand first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {productOptions.length === 0 ? (
                        <SelectItem value="__none__" disabled>No products for selected brand</SelectItem>
                      ) : productOptions.map(product => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} - {product.modelNumber || 'No model'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Rate *</Label>
                  <Input type="number" required value={formData.vendorPrice} onChange={e => setFormData(prev => ({ ...prev, vendorPrice: e.target.value }))} data-testid="vendor-price-input" />
                </div>
                <div>
                  <Label>Lead Time (Days)</Label>
                  <Input type="number" value={formData.leadTimeDays} onChange={e => setFormData(prev => ({ ...prev, leadTimeDays: e.target.value }))} />
                </div>
                <div>
                  <Label>Minimum Qty</Label>
                  <Input type="number" value={formData.minimumOrderQty} onChange={e => setFormData(prev => ({ ...prev, minimumOrderQty: e.target.value }))} />
                </div>
                <div>
                  <Label>Vendor SKU</Label>
                  <Input value={formData.vendorSku} onChange={e => setFormData(prev => ({ ...prev, vendorSku: e.target.value }))} />
                </div>
                <div>
                  <Label>Availability</Label>
                  <Select value={formData.availabilityStatus} onValueChange={value => setFormData(prev => ({ ...prev, availabilityStatus: value }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['In Stock', 'Limited', 'On Demand', 'Out of Stock'].map(status => (
                        <SelectItem key={status} value={status}>{status}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Available Qty</Label>
                  <Input type="number" value={formData.availableQuantity} onChange={e => setFormData(prev => ({ ...prev, availableQuantity: e.target.value }))} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 border-t border-slate-100 pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.preferredVendor} onChange={e => setFormData(prev => ({ ...prev, preferredVendor: e.target.checked }))} className="w-4 h-4 accent-amber-500" />
                  <span className="text-sm font-semibold text-slate-700">Preferred Vendor</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.status === 'Active'} onChange={e => setFormData(prev => ({ ...prev, status: e.target.checked ? 'Active' : 'Inactive' }))} className="w-4 h-4 accent-emerald-500" />
                  <span className="text-sm font-semibold text-slate-700">Active</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700" data-testid="submit-vendor-product-button">
                  {editingMapping ? 'Update' : 'Add'} Vendor Product
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger data-testid="filter-vendor"><SelectValue placeholder="Vendor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Vendors</SelectItem>
            {(data.vendors || []).map(vendor => (
              <SelectItem key={vendor.id} value={vendor.id}>{vendor.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={brandFilter} onValueChange={setBrandFilter}>
          <SelectTrigger data-testid="filter-brand"><SelectValue placeholder="Brand" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Brands</SelectItem>
            {allMappedBrands.map(brand => (
              <SelectItem key={brand} value={brand}>{brand}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={productFilter} onValueChange={setProductFilter}>
          <SelectTrigger data-testid="filter-product"><SelectValue placeholder="Product" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Products</SelectItem>
            {activeProducts.map(product => (
              <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-slate-100 rounded-xl overflow-x-auto">
        <table className="w-full min-w-[980px]" data-testid="vendor-products-table">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Vendor</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Brand</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Product</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Model</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">HSN / GST</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Rate</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">MOQ</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Lead</th>
              <th className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Pref</th>
              <th className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Status</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredMappings.length === 0 ? (
              <tr>
                <td colSpan="11" className="text-center py-12 text-sm text-slate-500">
                  No vendor products found. Map a vendor to a brand first, then add products for that brand.
                </td>
              </tr>
            ) : filteredMappings.map((mapping, index) => {
              const vendor = data.vendors.find(item => item.id === mapping.vendorId);
              const product = data.products.find(item => item.id === mapping.productId);
              const brand = mapping.brand || mapping.make || product?.brand || product?.make || 'N/A';
              const status = mapping.status || 'Active';
              return (
                <tr key={mapping.id} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'} data-testid={`vendor-product-row-${mapping.id}`}>
                  <td className="py-3 px-4 text-sm text-slate-900 font-medium">{vendor?.name || 'N/A'}</td>
                  <td className="py-3 px-4 text-sm text-slate-700">{brand}</td>
                  <td className="py-3 px-4 text-sm text-slate-700">{product?.name || 'N/A'}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{mapping.modelNumber || product?.modelNumber || '-'}</td>
                  <td className="py-3 px-4 text-sm text-slate-600">{mapping.hsnCode || product?.hsnCode || '-'} / {mapping.gstPercentage ?? product?.gstPercentage ?? 0}%</td>
                  <td className="py-3 px-4 text-sm text-slate-900 font-semibold text-right">Rs {Number(mapping.vendorPrice || 0).toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-sm text-slate-600 text-right">{mapping.minimumOrderQty || 1}</td>
                  <td className="py-3 px-4 text-sm text-slate-600 text-right">{mapping.leadTimeDays || 0}d</td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => togglePreferred(mapping)} className="p-1 rounded hover:bg-amber-50">
                      <Star size={18} weight={mapping.preferredVendor ? 'fill' : 'regular'} className={mapping.preferredVendor ? 'text-amber-500' : 'text-slate-300'} />
                    </button>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => toggleStatus(mapping)} className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                      {status}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => handleEdit(mapping)} className="p-2 hover:bg-slate-100 rounded-lg">
                        <Pencil size={16} className="text-slate-600" />
                      </button>
                      <button onClick={() => handleDelete(mapping.id)} className="p-2 hover:bg-red-50 rounded-lg">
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
