import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useERP, paymentTermsSummary } from '../context/ERPContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Checkbox } from '../components/ui/checkbox';
import { Eye, Trash, ArrowLeft, EnvelopeSimple, Printer, MagnifyingGlass, GitMerge, FileText } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { useSearchParams } from 'react-router-dom';
import { PODetailView } from '../components/PODetailView';
import { SendPODialog } from '../components/SendPODialog';

const PO_STATUS_TABS = [
  { key: 'All',               label: 'All',                icon: '📋', activeColor: 'bg-blue-600 text-white' },
  { key: 'Draft',             label: 'Draft',              icon: '✏️',  activeColor: 'bg-slate-700 text-white' },
  { key: 'Generated',         label: 'Generated',          icon: '📄', activeColor: 'bg-blue-500 text-white' },
  { key: 'Sent',              label: 'Sent',               icon: '📨', activeColor: 'bg-indigo-600 text-white' },
  { key: 'Partially Received',label: 'Partially Received', icon: '📦', activeColor: 'bg-amber-500 text-white' },
  { key: 'Completed',         label: 'Completed',          icon: '✅', activeColor: 'bg-emerald-600 text-white' },
];

export const PurchaseOrders = () => {
  const { data, updatePurchaseOrder, deletePurchaseOrder, generatePONumber } = useERP();
  const [searchParams] = useSearchParams();
  const statusFromUrl = searchParams.get('status');
  const getValidStatusTab = (status) => PO_STATUS_TABS.some(tab => tab.key === status) ? status : 'All';
  const [selectedPO, setSelectedPO] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list', 'detail', 'merged'
  const [sendDialogType, setSendDialogType] = useState(null);
  const [isSendOpen, setIsSendOpen] = useState(false);
  const printRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState(() => getValidStatusTab(statusFromUrl));
  const [checkedPOIds, setCheckedPOIds] = useState([]);
  const [mergedPO, setMergedPO] = useState(null);

  // Department checkboxes for Send
  const [deptChecks, setDeptChecks] = useState({ vendor: false, warehouse: false });
  const [sendQueue, setSendQueue] = useState([]);

  useEffect(() => {
    setActiveTab(getValidStatusTab(statusFromUrl));
    setCheckedPOIds([]);
    setSelectedPO(null);
    setMergedPO(null);
    setViewMode('list');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFromUrl]);

  const toggleDept = (dept) => setDeptChecks(prev => ({ ...prev, [dept]: !prev[dept] }));

  const handleSendToSelected = () => {
    const queue = ['vendor', 'warehouse'].filter(d => deptChecks[d]);
    if (queue.length === 0) {
      toast.error('Please select at least one department');
      return;
    }
    setSendQueue(queue.slice(1));
    setSendDialogType(queue[0]);
    setIsSendOpen(true);
  };

  const handleDialogOpenChange = (open) => {
    setIsSendOpen(open);
    if (!open) {
      if (sendQueue.length > 0) {
        const [next, ...rest] = sendQueue;
        setSendQueue(rest);
        setSendDialogType(next);
        setTimeout(() => setIsSendOpen(true), 200);
      } else {
        if (viewMode === 'merged') {
          checkedPOIds.forEach(id => updatePurchaseOrder(id, { status: 'Sent' }));
        } else if (selectedPO?.id) {
          updatePurchaseOrder(selectedPO.id, { status: 'Sent' });
        }
      }
    }
  };

  const handleViewPO = (po) => {
    setSelectedPO(po);
    setViewMode('detail');
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedPO(null);
    setMergedPO(null);
  };

  const handleDelete = (id) => {
    try {
      if (window.confirm('Are you sure you want to delete this PO?')) {
        deletePurchaseOrder(id);
        toast.success('PO deleted successfully');
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Purchase Order - ${selectedPO.poNumber}</title>
          <style>
            body { font-family: 'IBM Plex Sans', Arial, sans-serif; padding: 20px; color: #1e293b; }
            table { width: 100%; border-collapse: collapse; margin: 10px 0; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 12px; }
            th { background: #f1f5f9; font-weight: 600; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .font-bold { font-weight: 700; }
            .font-semibold { font-weight: 600; }
            .font-medium { font-weight: 500; }
            .mt-2 { margin-top: 8px; }
            .mb-2 { margin-top: 8px; }
            .mb-6 { margin-bottom: 24px; }
            .p-4 { padding: 16px; }
            .p-3 { padding: 12px; }
            .border { border: 1px solid #cbd5e1; }
            .grid { display: grid; gap: 16px; }
            .grid-cols-2 { grid-template-columns: 1fr 1fr; }
            .grid-cols-3 { grid-template-columns: 1fr 1fr 1fr; }
            h2 { text-align: center; text-decoration: underline; font-size: 18px; margin-bottom: 20px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h2>PURCHASE ORDER</h2>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const getVendorName = (vendorId) => {
    const vendor = data.vendors.find(v => v.id === vendorId);
    return vendor?.name || 'N/A';
  };

  const getLocationName = (locationId) => {
    const location = data.companyLocations.find(l => l.id === locationId);
    return location?.name || 'N/A';
  };

  // Search + tab filter
  const filteredPOs = useMemo(() => {
    let list = activeTab === 'All' ? data.purchaseOrders : data.purchaseOrders.filter(po => po.status === activeTab);
    if (searchTerm) {
      list = list.filter(po =>
        (po.poNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (po.status || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    return list;
  }, [data.purchaseOrders, searchTerm, activeTab]);

  const poTabCount = (key) => key === 'All' ? data.purchaseOrders.length : data.purchaseOrders.filter(po => po.status === key).length;

  // Checkbox handlers
  const toggleCheckPO = (poId) => {
    setCheckedPOIds(prev =>
      prev.includes(poId) ? prev.filter(id => id !== poId) : [...prev, poId]
    );
  };

  const toggleCheckAll = () => {
    if (checkedPOIds.length === filteredPOs.length) {
      setCheckedPOIds([]);
    } else {
      setCheckedPOIds(filteredPOs.map(po => po.id));
    }
  };

  const isAllChecked = filteredPOs.length > 0 && checkedPOIds.length === filteredPOs.length;

  // Merge selected POs
  const handleMergeSend = () => {
    if (checkedPOIds.length < 2) {
      toast.error('Select at least 2 POs to merge');
      return;
    }
    const selectedPOs = data.purchaseOrders.filter(po => checkedPOIds.includes(po.id));

    // Combine all items from selected POs
    const allItems = [];
    let totalQty = 0;
    let subtotal = 0;
    let tax = 0;
    let totalAmount = 0;

    selectedPOs.forEach(po => {
      po.items.forEach(item => allItems.push({ ...item }));
      totalQty += po.totalQuantity || 0;
      subtotal += po.subtotal || 0;
      tax += po.tax || 0;
      totalAmount += po.totalAmount || 0;
    });

    const merged = {
      ...selectedPOs[0],
      poNumber: selectedPOs.map(po => po.poNumber).join(' + '),
      items: allItems,
      totalQuantity: totalQty,
      subtotal,
      tax,
      totalAmount,
      _mergedFrom: selectedPOs.map(po => po.poNumber)
    };

    setMergedPO(merged);
    setSelectedPO(merged);
    setViewMode('merged');
  };

  // Determine vendor for dialog
  const activePO = viewMode === 'merged' ? mergedPO : selectedPO;
  const selectedVendor = activePO ? data.vendors.find(v => v.id === activePO.vendorId) : null;

  // ============ DETAIL / MERGED VIEW ============
  if ((viewMode === 'detail' || viewMode === 'merged') && activePO) {
    return (
      <div className="p-8">
        {/* Header with Back button and Action Buttons */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                onClick={handleBackToList}
                className="p-2 rounded-full hover:bg-slate-100 transition-colors"
                data-testid="back-to-po-list"
              >
                <ArrowLeft size={24} className="text-slate-700" />
              </button>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
                  {viewMode === 'merged' ? 'Merged Purchase Order' : 'Generate Purchase Order'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {activePO.poNumber} — {getVendorName(activePO.vendorId)}
                </p>
                {viewMode === 'merged' && activePO._mergedFrom && (
                  <p className="text-xs text-blue-600 mt-1">
                    Merged from: {activePO._mergedFrom.join(', ')}
                  </p>
                )}
              </div>
            </div>

            {/* Department Checkboxes + Send */}
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">Send To:</span>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-sm font-medium text-[#2563EB]">
                  <input
                    type="checkbox"
                    checked={deptChecks.vendor}
                    onChange={() => toggleDept('vendor')}
                    className="w-4 h-4 accent-blue-600"
                    data-testid="dept-check-vendor"
                  />
                  Vendor
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-sm font-medium text-emerald-600">
                  <input
                    type="checkbox"
                    checked={deptChecks.warehouse}
                    onChange={() => toggleDept('warehouse')}
                    className="w-4 h-4 accent-emerald-600"
                    data-testid="dept-check-warehouse"
                  />
                  Warehouse
                </label>
              </div>
              <button
                onClick={handleSendToSelected}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg shadow-md transition-transform hover:scale-105"
                style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' }}
                data-testid="send-to-selected-btn"
              >
                <EnvelopeSimple size={18} weight="bold" />
                Send
                {(deptChecks.vendor || deptChecks.warehouse) && (
                  <span className="ml-1 bg-white/20 text-white text-xs rounded-full px-1.5 py-0.5">
                    {['vendor', 'warehouse'].filter(d => deptChecks[d]).length}
                  </span>
                )}
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg shadow-md transition-transform hover:scale-105"
                style={{ background: 'linear-gradient(135deg, #1E293B, #0F172A)' }}
                data-testid="print-pdf-btn"
              >
                <Printer size={18} weight="bold" />
                Print / PDF
              </button>
            </div>
          </div>
        </div>

        {/* PO Document */}
        <div className="bg-white border border-slate-100 rounded-sm shadow-sm">
          <div ref={printRef}>
            <PODetailView
              po={activePO}
              vendor={selectedVendor}
              billingLocation={data.companyLocations.find(l => l.id === activePO.billingLocationId)}
              shippingLocation={data.companyLocations.find(l => l.id === activePO.shippingLocationId)}
            />
          </div>
        </div>

        {/* Send PO Dialog */}
        {selectedVendor && (
          <SendPODialog
            open={isSendOpen}
            onOpenChange={handleDialogOpenChange}
            po={activePO}
            vendor={selectedVendor}
            billingLocation={data.companyLocations.find(l => l.id === activePO.billingLocationId)}
            type={sendDialogType}
          />
        )}
      </div>
    );
  }

  // ============ LIST VIEW ============
  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900" style={{ fontFamily: 'Chivo, sans-serif' }}>
          Purchase Orders
        </h1>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {PO_STATUS_TABS.map(tab => {
          const isActive = activeTab === tab.key;
          const activeClass = isActive
            ? tab.activeColor + ' border-transparent shadow-sm font-semibold'
            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50 hover:text-slate-700';
          return (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setCheckedPOIds([]); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all ${activeClass}`}
              data-testid={`po-tab-${tab.key.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <span>{tab.icon}</span>
              {tab.label}
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25' : 'bg-slate-100 text-slate-500'}`}>
                {poTabCount(tab.key)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Merge Action Bar */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="relative max-w-sm flex-1">
          <MagnifyingGlass size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by PO number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="po-search-input"
          />
        </div>
        {checkedPOIds.length >= 2 && (
          <button
            onClick={handleMergeSend}
            className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-lg shadow-md transition-transform hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #7C3AED, #5B21B6)' }}
            data-testid="merge-send-po-btn"
          >
            <GitMerge size={18} weight="bold" />
            Merge & Send PO ({checkedPOIds.length} selected)
          </button>
        )}
        {checkedPOIds.length === 1 && (
          <button
            onClick={() => {
              const po = data.purchaseOrders.find(p => p.id === checkedPOIds[0]);
              if (po) handleViewPO(po);
            }}
            className="flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-lg shadow-md transition-transform hover:scale-105"
            style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' }}
            data-testid="send-single-po-btn"
          >
            <EnvelopeSimple size={18} weight="bold" />
            Send PO
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-100 rounded-xl overflow-hidden">
        <table className="w-full" data-testid="po-table">
          <thead className="bg-slate-50">
            <tr>
              <th className="py-3 px-4 w-12">
                <Checkbox
                  checked={isAllChecked}
                  onCheckedChange={toggleCheckAll}
                  data-testid="po-select-all-checkbox"
                />
              </th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">PO Number</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Source PR</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Vendor</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">PO Date</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Shipping To</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Status</th>
              <th className="text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Payment Terms</th>
              <th className="text-right text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Total Amount</th>
              <th className="text-right text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredPOs.length === 0 ? (
              <tr>
                <td colSpan="10" className="text-center py-12">
                  <div className="flex flex-col items-center gap-4">
                    <p className="text-sm text-slate-600">
                      {data.purchaseOrders.length === 0
                        ? 'No purchase orders yet. Create one from Purchase Request.'
                        : 'No POs match your search.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredPOs.map((po, idx) => {
                const isChecked = checkedPOIds.includes(po.id);
                const isDraft = po.status === 'Draft' && !po.poNumber;
                return (
                  <tr
                    key={po.id}
                    className={`${isChecked ? 'bg-blue-50' : idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} transition-colors`}
                    data-testid={`po-row-${po.id}`}
                  >
                    <td className="py-3 px-4">
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => toggleCheckPO(po.id)}
                        data-testid={`po-checkbox-${po.id}`}
                      />
                    </td>
                    <td className="py-3 px-4 text-sm">
                      {isDraft ? (
                        <span className="text-slate-400 italic">No PO# (Draft)</span>
                      ) : (
                        <span className="text-slate-900 font-medium">{po.poNumber}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {po.source_pr_number || po.sourcePRNumber || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">{getVendorName(po.vendorId)}</td>
                    <td className="py-3 px-4 text-sm text-slate-600">{po.poDate}</td>
                    <td className="py-3 px-4 text-sm text-slate-600">{getLocationName(po.shippingLocationId)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-sm ${
                        po.status === 'Draft' ? 'bg-amber-100 text-amber-700' :
                        po.status === 'Generated' ? 'bg-blue-100 text-blue-700' :
                        po.status === 'Sent' ? 'bg-indigo-100 text-indigo-700' :
                        po.status === 'Partially Received' ? 'bg-yellow-100 text-yellow-800' :
                        po.status === 'Completed' ? 'bg-green-100 text-green-800' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {po.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[180px] truncate" title={paymentTermsSummary(po.paymentTerms)}>
                      {paymentTermsSummary(po.paymentTerms) || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-900 font-semibold text-right">₹{po.totalAmount.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-2">
                        {isDraft && (
                          <button
                            onClick={() => {
                              generatePONumber(po.id);
                              toast.success('PO number generated');
                            }}
                            className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Generate PO Number"
                            data-testid={`generate-po-number-${po.id}`}
                          >
                            <FileText size={16} className="text-blue-600" />
                          </button>
                        )}
                        <button
                          onClick={() => handleViewPO(po)}
                          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                          data-testid={`view-po-${po.id}`}
                        >
                          <Eye size={16} className="text-slate-600" />
                        </button>
                        <button
                          onClick={() => handleDelete(po.id)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          data-testid={`delete-po-${po.id}`}
                        >
                          <Trash size={16} className="text-red-600" />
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
  );
};
