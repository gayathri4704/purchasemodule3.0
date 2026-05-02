import React, { useMemo, useState } from 'react';
import { useERP } from '../context/ERPContext';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Pencil, Trash } from '@phosphor-icons/react';
import { toast } from 'sonner';

const EMPTY = {
  vendorId: '',
  brand: '',
  status: 'Active',
  paymentTerms: 'Credit',
  creditDays: '30'
};

const normalize = (value) => String(value || '').trim().toLowerCase();

export const VendorMapping = () => {
  const {
    data,
    addVendorBrandMapping,
    updateVendorBrandMapping,
    deleteVendorBrandMapping
  } = useERP();

  const [isOpen, setIsOpen] = useState(false);
  const [editingMapping, setEditingMapping] = useState(null);
  const [statusFilter, setStatusFilter] = useState('Active');
  const [vendorFilter, setVendorFilter] = useState('All');
  const [brandFilter, setBrandFilter] = useState('All');
  const [formData, setFormData] = useState(EMPTY);

  const activeProducts = (data.products || []).filter(product => product.isActive !== false);
  const activeVendors = (data.vendors || []).filter(vendor => vendor.isActive !== false);

  const brandOptions = useMemo(() => (
    [...new Set(activeProducts.map(product => product.brand || product.make).filter(Boolean))]
  ), [activeProducts]);

  const filteredMappings = useMemo(() => {
    const uniqueRows = [];
    const seen = new Set();

    (data.vendorBrandMappings || []).forEach(mapping => {
      const key = `${mapping.vendorId}|${normalize(mapping.brand)}`;
      if (seen.has(key)) return;
      seen.add(key);
      uniqueRows.push(mapping);
    });

    return uniqueRows.filter(mapping => {
      if (statusFilter !== 'All' && (mapping.status || 'Active') !== statusFilter) return false;
      if (vendorFilter !== 'All' && mapping.vendorId !== vendorFilter) return false;
      if (brandFilter !== 'All' && normalize(mapping.brand) !== normalize(brandFilter)) return false;
      return true;
    });
  }, [data.vendorBrandMappings, statusFilter, vendorFilter, brandFilter]);

  const isDuplicateMapping = (mapping) => (
    (data.vendorBrandMappings || []).some(existing =>
      existing.id !== editingMapping?.id &&
      existing.vendorId === mapping.vendorId &&
      normalize(existing.brand) === normalize(mapping.brand)
    )
  );

  const resetForm = () => {
    setEditingMapping(null);
    setFormData(EMPTY);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const payload = {
      vendorId: formData.vendorId,
      brand: formData.brand.trim(),
      status: formData.status,
      paymentTerms: formData.paymentTerms || 'Credit',
      creditDays: formData.creditDays || '30'
    };

    if (isDuplicateMapping(payload)) {
      toast.error('This vendor is already mapped to that brand');
      return;
    }

    if (editingMapping) {
      updateVendorBrandMapping(editingMapping.id, payload);
      toast.success('Vendor-brand mapping updated');
    } else {
      addVendorBrandMapping(payload);
      toast.success('Vendor-brand mapping added');
    }

    setIsOpen(false);
    resetForm();
  };

  const handleEdit = (mapping) => {
    setEditingMapping(mapping);
    setFormData({
      ...EMPTY,
      vendorId: mapping.vendorId || '',
      brand: mapping.brand || '',
      status: mapping.status || 'Active',
      paymentTerms: mapping.paymentTerms || 'Credit',
      creditDays: mapping.creditDays || '30'
    });
    setIsOpen(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Delete this vendor-brand mapping?')) {
      deleteVendorBrandMapping(id);
      toast.success('Vendor-brand mapping deleted');
    }
  };

  const toggleStatus = (mapping) => {
    updateVendorBrandMapping(mapping.id, { status: (mapping.status || 'Active') === 'Active' ? 'Inactive' : 'Active' });
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Vendor Brand Mapping
          </h1>
          <p className="text-sm text-slate-500 mt-1">Map which brands each vendor supports. Product, rate and delivery details are added in Vendor Product.</p>
        </div>

        <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shrink-0" data-testid="add-mapping-button">
              <Plus size={20} className="mr-2" weight="regular" />
              Add Mapping
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{editingMapping ? 'Edit Vendor Brand Mapping' : 'Add Vendor Brand Mapping'}</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-5" data-testid="mapping-form">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Vendor *</Label>
                  <Select value={formData.vendorId} onValueChange={(value) => setFormData(prev => ({ ...prev, vendorId: value }))} required>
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
                  <Select value={formData.brand} onValueChange={(value) => setFormData(prev => ({ ...prev, brand: value }))} required>
                    <SelectTrigger data-testid="brand-select"><SelectValue placeholder="Select brand" /></SelectTrigger>
                    <SelectContent>
                      {brandOptions.map(brand => (
                        <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer border-t border-slate-100 pt-4">
                <input type="checkbox" checked={formData.status === 'Active'} onChange={event => setFormData(prev => ({ ...prev, status: event.target.checked ? 'Active' : 'Inactive' }))} className="w-4 h-4 accent-emerald-500" data-testid="active-checkbox" />
                <span className="text-sm font-semibold text-slate-700">Active</span>
              </label>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                Only brand-level mapping is handled here. Products, rate, GST and delivery days are added in Vendor Product.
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger data-testid="filter-status"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Statuses</SelectItem>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="Inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>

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
            {brandOptions.map(brand => (
              <SelectItem key={brand} value={brand}>{brand}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-white border border-slate-100 rounded-xl overflow-x-auto">
        <table className="w-full" data-testid="mapping-table">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">S.No</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Vendor</th>
              <th className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Brand</th>
              <th className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Status</th>
              <th className="text-right text-xs font-semibold uppercase tracking-wider text-slate-500 py-3 px-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredMappings.length === 0 ? (
              <tr>
                <td colSpan="5" className="text-center text-sm text-slate-500 py-12">No vendor-brand mappings match the current filters.</td>
              </tr>
            ) : filteredMappings.map((mapping, index) => {
              const vendor = data.vendors.find(item => item.id === mapping.vendorId);
              const status = mapping.status || 'Active';
              return (
                <tr key={mapping.id} className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50'} data-testid={`mapping-row-${mapping.id}`}>
                  <td className="py-3 px-4 text-sm text-slate-600">{index + 1}</td>
                  <td className="py-3 px-4 text-sm text-slate-900 font-medium">{vendor?.name || 'N/A'}</td>
                  <td className="py-3 px-4 text-sm text-slate-700">{mapping.brand || 'N/A'}</td>
                  <td className="py-3 px-4 text-center">
                    <button onClick={() => toggleStatus(mapping)} className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`} data-testid={`status-toggle-${mapping.id}`}>
                      {status}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => handleEdit(mapping)} className="p-2 hover:bg-slate-100 rounded-lg" data-testid={`edit-mapping-${mapping.id}`}>
                        <Pencil size={16} className="text-slate-600" />
                      </button>
                      <button onClick={() => handleDelete(mapping.id)} className="p-2 hover:bg-red-50 rounded-lg" data-testid={`delete-mapping-${mapping.id}`}>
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
