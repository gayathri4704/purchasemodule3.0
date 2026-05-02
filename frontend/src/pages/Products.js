import React, { useState } from 'react';
import { useERP } from '../context/ERPContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Plus, Pencil, Trash } from '@phosphor-icons/react';

export const Products = () => {
  const { data, addProduct, updateProduct, deleteProduct, hasPermission, getFieldConfig } = useERP();
  const [isOpen, setIsOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const EMPTY = {
    name: '',
    code: '',
    modelNumber: '',
    brand: '',
    category: '',
    subCategory: '',
    itemType: '',
    unit: 'Piece',
    hsnCode: '',
    gstPercentage: '',
    warranty: '',
    description: '',
    isActive: true
  };
  const [formData, setFormData] = useState(EMPTY);

  // Permission checks
  const canViewProducts = hasPermission('view_products');
  const canCreateProducts = hasPermission('create_products') || hasPermission('*');
  const canEditProducts = hasPermission('edit_products') || hasPermission('*');
  const canDeleteProducts = hasPermission('delete_products') || hasPermission('*');

  if (!canViewProducts) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Access Denied</h1>
          <p>You don't have permission to view products.</p>
        </div>
      </div>
    );
  }

  // Field configuration helpers
  const getProductFieldConfig = (field) => getFieldConfig('products', field);
  const isFieldVisible = (field) => getProductFieldConfig(field).visible;
  const isFieldEditable = (field) => getProductFieldConfig(field).editable;
  const isFieldRequired = (field) => getProductFieldConfig(field).required;

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      gstPercentage: Number(formData.gstPercentage),
      isActive: formData.isActive !== false
    };
    if (editingProduct) updateProduct(editingProduct.id, payload);
    else addProduct(payload);
    setIsOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData(EMPTY);
    setEditingProduct(null);
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({ ...EMPTY, ...product, isActive: product.isActive !== false });
    setIsOpen(true);
  };

  const toggleActive = (product) => {
    updateProduct(product.id, { isActive: product.isActive === false });
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      deleteProduct(id);
    }
  };

  const filteredProducts = data.products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.modelNumber.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
          Products
        </h1>
        <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            {canCreateProducts && (
              <Button className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl" data-testid="add-product-button">
                <Plus size={20} className="mr-2" weight="regular" />
                Add Product
              </Button>
            )}
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="product-form">
              <div className="grid grid-cols-2 gap-4">
                {isFieldVisible('name') && (
                  <div>
                    <Label htmlFor="name">Product Name {isFieldRequired('name') ? '*' : ''}</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required={isFieldRequired('name')}
                      readOnly={!isFieldEditable('name')}
                      data-testid="product-name-input"
                    />
                  </div>
                )}
                {isFieldVisible('code') && (
                  <div>
                    <Label htmlFor="code">Product Code {isFieldRequired('code') ? '*' : ''}</Label>
                    <Input
                      id="code"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required={isFieldRequired('code')}
                      readOnly={!isFieldEditable('code')}
                    />
                  </div>
                )}
                {isFieldVisible('modelNumber') && (
                  <div>
                    <Label htmlFor="modelNumber">Model Number {isFieldRequired('modelNumber') ? '*' : ''}</Label>
                    <Input
                      id="modelNumber"
                      value={formData.modelNumber}
                      onChange={(e) => setFormData({ ...formData, modelNumber: e.target.value })}
                      required={isFieldRequired('modelNumber')}
                      readOnly={!isFieldEditable('modelNumber')}
                      data-testid="product-model-input"
                    />
                  </div>
                )}
                {isFieldVisible('brand') && (
                  <div>
                    <Label htmlFor="brand">Brand {isFieldRequired('brand') ? '*' : ''}</Label>
                    <Input
                      id="brand"
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      required={isFieldRequired('brand')}
                      readOnly={!isFieldEditable('brand')}
                    />
                  </div>
                )}
                {isFieldVisible('category') && (
                  <div>
                    <Label htmlFor="category">Category {isFieldRequired('category') ? '*' : ''}</Label>
                    <Input
                      id="category"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      required={isFieldRequired('category')}
                      readOnly={!isFieldEditable('category')}
                    />
                  </div>
                )}
                {isFieldVisible('subCategory') && (
                  <div>
                    <Label htmlFor="subCategory">Sub Category {isFieldRequired('subCategory') ? '*' : ''}</Label>
                    <Input
                      id="subCategory"
                      value={formData.subCategory}
                      onChange={(e) => setFormData({ ...formData, subCategory: e.target.value })}
                      required={isFieldRequired('subCategory')}
                      readOnly={!isFieldEditable('subCategory')}
                    />
                  </div>
                )}
                {isFieldVisible('itemType') && (
                  <div>
                    <Label htmlFor="itemType">Item Type {isFieldRequired('itemType') ? '*' : ''}</Label>
                    <Input
                      id="itemType"
                      value={formData.itemType}
                      onChange={(e) => setFormData({ ...formData, itemType: e.target.value })}
                      required={isFieldRequired('itemType')}
                      readOnly={!isFieldEditable('itemType')}
                    />
                  </div>
                )}
                {isFieldVisible('unit') && (
                  <div>
                    <Label htmlFor="unit">Unit {isFieldRequired('unit') ? '*' : ''}</Label>
                    <Input
                      id="unit"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      required={isFieldRequired('unit')}
                      readOnly={!isFieldEditable('unit')}
                    />
                  </div>
                )}
                {isFieldVisible('hsnCode') && (
                  <div>
                    <Label htmlFor="hsnCode">HSN Code {isFieldRequired('hsnCode') ? '*' : ''}</Label>
                    <Input
                      id="hsnCode"
                      value={formData.hsnCode}
                      onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                      required={isFieldRequired('hsnCode')}
                      readOnly={!isFieldEditable('hsnCode')}
                    />
                  </div>
                )}
                {isFieldVisible('gstPercentage') && (
                  <div>
                    <Label htmlFor="gstPercentage">GST % {isFieldRequired('gstPercentage') ? '*' : ''}</Label>
                    <Input
                      id="gstPercentage"
                      type="number"
                      value={formData.gstPercentage}
                      onChange={(e) => setFormData({ ...formData, gstPercentage: e.target.value })}
                      required={isFieldRequired('gstPercentage')}
                      readOnly={!isFieldEditable('gstPercentage')}
                    />
                  </div>
                )}
                {isFieldVisible('warranty') && (
                  <div>
                    <Label htmlFor="warranty">Warranty {isFieldRequired('warranty') ? '*' : ''}</Label>
                    <Input
                      id="warranty"
                      value={formData.warranty}
                      onChange={(e) => setFormData({ ...formData, warranty: e.target.value })}
                      placeholder="e.g., 1 year"
                      required={isFieldRequired('warranty')}
                      readOnly={!isFieldEditable('warranty')}
                      data-testid="product-warranty-input"
                    />
                  </div>
                )}
              </div>
              {isFieldVisible('description') && (
                <div>
                  <Label htmlFor="description">Description {isFieldRequired('description') ? '*' : ''}</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    required={isFieldRequired('description')}
                    readOnly={!isFieldEditable('description')}
                  />
                </div>
              )}
              <label className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  checked={formData.isActive !== false}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 accent-emerald-500"
                  data-testid="product-active-checkbox"
                />
                <span className="text-sm font-semibold text-slate-700">Active (available for selection in PR / PO)</span>
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700"
                  data-testid="product-submit-button"
                  disabled={editingProduct ? !canEditProducts : !canCreateProducts}
                >
                  {editingProduct ? 'Update' : 'Add'} Product
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-6">
        <Input
          placeholder="Search by name, code, or model number..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
          data-testid="product-search-input"
        />
      </div>

      <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
        <table className="w-full" data-testid="products-table">
          <thead className="bg-slate-50">
            <tr>
              {isFieldVisible('name') && <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Name</th>}
              {isFieldVisible('code') && <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Code</th>}
              {isFieldVisible('modelNumber') && <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Model Number</th>}
              {isFieldVisible('brand') && <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Brand</th>}
              {isFieldVisible('hsnCode') && <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">HSN Code</th>}
              {isFieldVisible('gstPercentage') && <th className="text-right text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">GST %</th>}
              <th className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Status</th>
              {(canEditProducts || canDeleteProducts) && <th className="text-right text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((product, idx) => (
              <tr key={product.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} data-testid={`product-row-${product.id}`}>
                {isFieldVisible('name') && <td className="py-3 px-4 text-sm text-slate-900 font-medium">{product.name}</td>}
                {isFieldVisible('code') && <td className="py-3 px-4 text-sm text-slate-600">{product.code}</td>}
                {isFieldVisible('modelNumber') && <td className="py-3 px-4 text-sm text-slate-600">{product.modelNumber}</td>}
                {isFieldVisible('brand') && <td className="py-3 px-4 text-sm text-slate-600">{product.brand}</td>}
                {isFieldVisible('hsnCode') && <td className="py-3 px-4 text-sm text-slate-600">{product.hsnCode}</td>}
                {isFieldVisible('gstPercentage') && <td className="py-3 px-4 text-sm text-slate-900 font-semibold text-right">{product.gstPercentage}%</td>}
                <td className="py-3 px-4 text-center">
                  <button
                    onClick={() => canEditProducts && toggleActive(product)}
                    disabled={!canEditProducts}
                    className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${product.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'} ${!canEditProducts ? 'cursor-not-allowed opacity-50' : ''}`}
                    data-testid={`product-status-toggle-${product.id}`}
                  >
                    {product.isActive !== false ? 'Active' : 'Inactive'}
                  </button>
                </td>
                {(canEditProducts || canDeleteProducts) && (
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-2">
                      {canEditProducts && (
                        <button
                          onClick={() => handleEdit(product)}
                          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                          data-testid={`edit-product-${product.id}`}
                        >
                          <Pencil size={16} className="text-slate-600" />
                        </button>
                      )}
                      {canDeleteProducts && (
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          data-testid={`delete-product-${product.id}`}
                        >
                          <Trash size={16} className="text-red-600" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
