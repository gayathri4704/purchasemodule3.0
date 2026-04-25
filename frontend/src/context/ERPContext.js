import React, { createContext, useContext, useState, useEffect } from 'react';

const ERPContext = createContext();

export const useERP = () => {
  const context = useContext(ERPContext);
  if (!context) {
    throw new Error('useERP must be used within ERPProvider');
  }
  return context;
};

const STORAGE_KEY = 'erp_data';

// ─── Payment Terms summary helper ──────────────────────────────────────────
// Renders a one-line summary of any paymentTerms object — MD/Approver friendly.
// Shapes supported: Full Payment, Advance, Credit, Payment with Slots, Hybrid, Custom
// + legacy values (Slots, Credit Days, Milestone, Full Payment).
export const paymentTermsSummary = (pt) => {
  if (!pt || !pt.paymentType) return '';
  const t = pt.paymentType;
  const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const dateStr = (d) => {
    if (!d) return '';
    // Normalise YYYY-MM-DD → DD/MM/YYYY for display
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
  };

  if (t === 'Full Payment') {
    const cond = pt.condition ? ` ${pt.condition}` : '';
    const due = pt.dueDate ? `, Due Date: ${dateStr(pt.dueDate)}` : '';
    return `Full Payment${cond}${due}`.trim();
  }

  if (t === 'Advance') {
    const isPct = (pt.advanceMode || '%') === '%';
    const advHead = isPct
      ? `${pt.advancePercent || 0}% Advance${pt.advanceAmount ? ' ' + fmt(pt.advanceAmount) : ''}`
      : `Advance ${fmt(pt.advanceAmount)}`;
    const advDue = pt.dueDate ? ` Due: ${dateStr(pt.dueDate)}` : '';
    const balAmt = pt.balanceAmount ? ` ${fmt(pt.balanceAmount)}` : '';
    const balDue = pt.balanceDueDate ? ` Due: ${dateStr(pt.balanceDueDate)}` : '';
    const balCond = pt.balanceCondition ? ` ${pt.balanceCondition}` : '';
    return `${advHead}${advDue} + Balance${balAmt}${balDue}${balCond}`.trim();
  }

  if (t === 'Credit' || t === 'Credit Days') {
    const days = pt.creditDays === 'Custom' ? pt.customCreditDays : pt.creditDays;
    const amt = pt.creditAmount ? ` ${fmt(pt.creditAmount)}` : '';
    const due = pt.dueDate ? `, Due: ${dateStr(pt.dueDate)}` : '';
    return `Credit${amt} - ${days || '—'} Days${due}`;
  }

  if (t === 'Payment with Slots' || t === 'Slots' || t === 'Milestone') {
    const slots = pt.slots || [];
    if (slots.length === 0) return 'Payment with Slots';
    return slots.map((s, i) => {
      const label = s.label || (i === 0 ? 'Advance' : `Slot ${i}`);
      const amt = s.amount ? ` ${fmt(s.amount)}` : '';
      const due = s.dueDate ? ` (${dateStr(s.dueDate)})` : '';
      return `${label}${amt}${due}`;
    }).join(' + ');
  }

  if (t === 'Hybrid') {
    const adv = Number(pt.advancePercent) || 0;
    const advAmt = pt.advanceAmount ? ` ${fmt(pt.advanceAmount)}` : '';
    const advDue = pt.dueDate ? ` Due: ${dateStr(pt.dueDate)}` : '';
    const balAmt = pt.balanceAmount ? ` ${fmt(pt.balanceAmount)}` : '';
    const balDays = pt.creditDays;
    const balDue = pt.balanceDueDate ? ` Due: ${dateStr(pt.balanceDueDate)}` : '';
    const credit = balDays ? ` on ${balDays} Days Credit` : ' on Dispatch';
    return `${adv}% Advance${advAmt}${advDue} + Balance${balAmt}${credit}${balDue}`.trim();
  }

  if (t === 'Custom') {
    const text = (pt.customText || '').trim();
    const parts = [];
    if (text) parts.push(text);
    if (pt.advancePercent || pt.advanceAmount) {
      const isPct = (pt.advanceMode || '%') === '%';
      const advHead = isPct
        ? `${pt.advancePercent || 0}% Advance${pt.advanceAmount ? ' ' + fmt(pt.advanceAmount) : ''}`
        : `Advance ${fmt(pt.advanceAmount)}`;
      const advDue = pt.dueDate ? ` Due: ${dateStr(pt.dueDate)}` : '';
      parts.push(`${advHead}${advDue}`);
    }
    if (pt.balanceAmount || pt.balanceDueDate) {
      const balAmt = pt.balanceAmount ? ` ${fmt(pt.balanceAmount)}` : '';
      const balDue = pt.balanceDueDate ? ` Due: ${dateStr(pt.balanceDueDate)}` : '';
      parts.push(`Balance${balAmt}${balDue}`.trim());
    }
    return parts.length === 0 ? 'Custom - —' : `Custom - ${parts.join(' + ')}`;
  }

  return t;
};

// ─── Compute due date from PO date + credit days ──────────────────────────
export const computeDueDate = (poDate, creditDays) => {
  const days = Number(creditDays) || 0;
  if (!poDate || !days) return '';
  const d = new Date(poDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const initialData = {
  companyLocations: [
    {
      id: 'LOC001',
      name: 'JR TechLabs Pvt.Ltd - HQ',
      address: 'G4, Royal Towers, A-20, 1st Cross West Thillainagar',
      city: 'Trichy',
      state: 'Tamil Nadu',
      stateCode: '33',
      pincode: '620018',
      gstin: '33AACCJ5647F1ZP',
      cin: 'U51900TN2011PTC079922',
      msmeNo: 'UDYAM-TN-27-0008900',
      pan: 'AACCJ5647F',
      email: 'purchaseorder@jrtechlabs.com',
      isActive: true
    },
    {
      id: 'LOC002',
      name: 'Delhi Branch',
      address: '456 Corporate Tower, Connaught Place',
      city: 'New Delhi',
      state: 'Delhi',
      stateCode: '07',
      pincode: '110001',
      gstin: '07AABCU9603R1ZD',
      cin: 'U51900TN2011PTC079922',
      msmeNo: '',
      pan: 'AACCJ5647F',
      email: 'delhi@jrtechlabs.com',
      isActive: true
    },
    {
      id: 'LOC003',
      name: 'Bangalore Warehouse',
      address: '789 Tech Hub, Electronic City',
      city: 'Bangalore',
      state: 'Karnataka',
      stateCode: '29',
      pincode: '560100',
      gstin: '29AABCU9603R1ZK',
      cin: 'U51900TN2011PTC079922',
      msmeNo: '',
      pan: 'AACCJ5647F',
      email: 'bangalore@jrtechlabs.com',
      isActive: true
    }
  ],
  products: [
    {
      id: 'PROD001',
      name: 'Dell Laptop',
      code: 'DELL-LAP-001',
      modelNumber: 'LATITUDE-5420',
      brand: 'Dell',
      category: 'Electronics',
      subCategory: 'Laptops',
      itemType: 'Finished Goods',
      unit: 'Piece',
      hsnCode: '84713000',
      gstPercentage: 18,
      description: 'Dell Latitude 5420 Business Laptop'
    },
    {
      id: 'PROD002',
      name: 'HP Monitor',
      code: 'HP-MON-001',
      modelNumber: 'E24-G4',
      brand: 'HP',
      category: 'Electronics',
      subCategory: 'Monitors',
      itemType: 'Finished Goods',
      unit: 'Piece',
      hsnCode: '85285200',
      gstPercentage: 18,
      description: 'HP E24 G4 24-inch Monitor'
    },
    {
      id: 'PROD003',
      name: 'Logitech Mouse',
      code: 'LOG-MOU-001',
      modelNumber: 'MX-MASTER-3S',
      brand: 'Logitech',
      category: 'Electronics',
      subCategory: 'Peripherals',
      itemType: 'Finished Goods',
      unit: 'Piece',
      hsnCode: '84716060',
      gstPercentage: 18,
      description: 'Logitech MX Master 3S Wireless Mouse'
    },
    {
      id: 'PROD004',
      name: 'Office Chair',
      code: 'FUR-CHR-001',
      modelNumber: 'ERGOPRO-X1',
      brand: 'Featherlite',
      category: 'Furniture',
      subCategory: 'Chairs',
      itemType: 'Finished Goods',
      unit: 'Piece',
      hsnCode: '94013000',
      gstPercentage: 12,
      description: 'Ergonomic Office Chair with Lumbar Support'
    }
  ],
  vendors: [
    {
      id: 'VEND001',
      name: 'Tech Solutions Pvt Ltd',
      contactPerson: 'Rajesh Kumar',
      mobile: '+91-9876543210',
      email: 'rajesh@techsolutions.com',
      gstNumber: '27AABCT1332L1Z1',
      paymentTerms: 'Net 30',
      creditLimit: 500000,
      locations: [
        {
          id: 'VL001',
          address: '15 Tech Park, Powai',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400076'
        }
      ],
      isActive: true
    },
    {
      id: 'VEND002',
      name: 'Global Peripherals Inc',
      contactPerson: 'Priya Sharma',
      mobile: '+91-9876543211',
      email: 'priya@globalperipherals.com',
      gstNumber: '07AABCG1234M1Z5',
      paymentTerms: 'Net 45',
      creditLimit: 750000,
      locations: [
        {
          id: 'VL002',
          address: '22 Industrial Area, Okhla',
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110020'
        }
      ],
      isActive: true
    },
    {
      id: 'VEND003',
      name: 'Furniture World',
      contactPerson: 'Amit Patel',
      mobile: '+91-9876543212',
      email: 'amit@furnitureworld.com',
      gstNumber: '29AABCF5678N1Z8',
      paymentTerms: 'Net 60',
      creditLimit: 300000,
      locations: [
        {
          id: 'VL003',
          address: '88 Furniture Lane, Peenya',
          city: 'Bangalore',
          state: 'Karnataka',
          pincode: '560058'
        }
      ],
      isActive: true
    }
  ],
  vendorProductMappings: [
    {
      id: 'VPM001',
      vendorId: 'VEND001',
      productId: 'PROD001',
      modelNumber: 'LATITUDE-5420',
      vendorPrice: 65000,
      leadTimeDays: 7,
      minimumOrderQty: 5
    },
    {
      id: 'VPM002',
      vendorId: 'VEND001',
      productId: 'PROD002',
      modelNumber: 'E24-G4',
      vendorPrice: 18000,
      leadTimeDays: 5,
      minimumOrderQty: 10
    },
    {
      id: 'VPM003',
      vendorId: 'VEND002',
      productId: 'PROD003',
      modelNumber: 'MX-MASTER-3S',
      vendorPrice: 8500,
      leadTimeDays: 3,
      minimumOrderQty: 20
    },
    {
      id: 'VPM004',
      vendorId: 'VEND002',
      productId: 'PROD002',
      modelNumber: 'E24-G4',
      vendorPrice: 17500,
      leadTimeDays: 4,
      minimumOrderQty: 15
    },
    {
      id: 'VPM005',
      vendorId: 'VEND003',
      productId: 'PROD004',
      modelNumber: 'ERGOPRO-X1',
      vendorPrice: 12000,
      leadTimeDays: 10,
      minimumOrderQty: 5
    }
  ],
  purchaseOrders: [],
  purchaseRequests: [],
  grns: [],
  invoices: [],
  payments: [],
  trackerEntries: {}
};

export const ERPProvider = ({ children }) => {
  const [data, setData] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return initialData;
      }
    }
    return initialData;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const addCompanyLocation = (location) => {
    const newLocation = {
      ...location,
      id: `LOC${String(data.companyLocations.length + 1).padStart(3, '0')}`
    };
    setData(prev => ({
      ...prev,
      companyLocations: [...prev.companyLocations, newLocation]
    }));
  };

  const updateCompanyLocation = (id, updates) => {
    setData(prev => ({
      ...prev,
      companyLocations: prev.companyLocations.map(loc =>
        loc.id === id ? { ...loc, ...updates } : loc
      )
    }));
  };

  const deleteCompanyLocation = (id) => {
    setData(prev => ({
      ...prev,
      companyLocations: prev.companyLocations.filter(loc => loc.id !== id)
    }));
  };

  const addProduct = (product) => {
    const newProduct = {
      ...product,
      id: `PROD${String(data.products.length + 1).padStart(3, '0')}`
    };
    setData(prev => ({
      ...prev,
      products: [...prev.products, newProduct]
    }));
  };

  const updateProduct = (id, updates) => {
    setData(prev => ({
      ...prev,
      products: prev.products.map(prod =>
        prod.id === id ? { ...prod, ...updates } : prod
      )
    }));
  };

  const deleteProduct = (id) => {
    setData(prev => ({
      ...prev,
      products: prev.products.filter(prod => prod.id !== id)
    }));
  };

  const addVendor = (vendor) => {
    const newVendor = {
      ...vendor,
      id: `VEND${String(data.vendors.length + 1).padStart(3, '0')}`
    };
    setData(prev => ({
      ...prev,
      vendors: [...prev.vendors, newVendor]
    }));
  };

  const updateVendor = (id, updates) => {
    setData(prev => ({
      ...prev,
      vendors: prev.vendors.map(vend =>
        vend.id === id ? { ...vend, ...updates } : vend
      )
    }));
  };

  const deleteVendor = (id) => {
    setData(prev => ({
      ...prev,
      vendors: prev.vendors.filter(vend => vend.id !== id)
    }));
  };

  const addVendorProductMapping = (mapping) => {
    const newMapping = {
      status: 'Active',
      preferredVendor: false,
      ...mapping,
      id: `VPM${String(data.vendorProductMappings.length + 1).padStart(3, '0')}`
    };
    setData(prev => ({
      ...prev,
      vendorProductMappings: [...prev.vendorProductMappings, newMapping]
    }));
  };

  const updateVendorProductMapping = (id, updates) => {
    setData(prev => ({
      ...prev,
      vendorProductMappings: prev.vendorProductMappings.map(map =>
        map.id === id ? { ...map, ...updates } : map
      )
    }));
  };

  const deleteVendorProductMapping = (id) => {
    setData(prev => ({
      ...prev,
      vendorProductMappings: prev.vendorProductMappings.filter(map => map.id !== id)
    }));
  };

  const addPurchaseOrder = (po, isDraft = false) => {
    const currentDate = new Date();
    
    const newPO = {
      ...po,
      id: `PO${String(data.purchaseOrders.length + 1).padStart(5, '0')}`,
      poNumber: isDraft ? '' : null, // Draft = no PO number
      poDate: currentDate.toISOString().split('T')[0],
      status: isDraft ? 'Draft' : 'Generated'
    };

    // Only assign PO number if not draft
    if (!isDraft) {
      const vendorLocationKey = po.vendorLocationId 
        ? `${po.vendorId}_${po.vendorLocationId}` 
        : po.vendorId;
      
      // Count only Generated/Sent/etc POs (not Drafts) for this vendor+location
      const existingNumberedPOs = data.purchaseOrders.filter(existingPO => {
        if (!existingPO.poNumber) return false; // skip drafts
        const existingKey = existingPO.vendorLocationId 
          ? `${existingPO.vendorId}_${existingPO.vendorLocationId}` 
          : existingPO.vendorId;
        return existingKey === vendorLocationKey;
      });
      
      const sequentialNumber = existingNumberedPOs.length + 1;
      const month = String(currentDate.getMonth() + 1).padStart(2, '0');
      const year = String(currentDate.getFullYear()).slice(-2);
      newPO.poNumber = `PO / ${month}${year} / ${String(sequentialNumber).padStart(4, '0')}`;
    }

    setData(prev => ({
      ...prev,
      purchaseOrders: [...prev.purchaseOrders, newPO]
    }));
    return newPO;
  };

  const generatePONumber = (poId) => {
    const po = data.purchaseOrders.find(p => p.id === poId);
    if (!po || po.poNumber) return po; // Already has number

    const currentDate = new Date();
    const vendorLocationKey = po.vendorLocationId 
      ? `${po.vendorId}_${po.vendorLocationId}` 
      : po.vendorId;
    
    const existingNumberedPOs = data.purchaseOrders.filter(existingPO => {
      if (!existingPO.poNumber || existingPO.id === poId) return false;
      const existingKey = existingPO.vendorLocationId 
        ? `${existingPO.vendorId}_${existingPO.vendorLocationId}` 
        : existingPO.vendorId;
      return existingKey === vendorLocationKey;
    });
    
    const sequentialNumber = existingNumberedPOs.length + 1;
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);
    const poNumber = `PO / ${month}${year} / ${String(sequentialNumber).padStart(4, '0')}`;

    setData(prev => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map(p =>
        p.id === poId ? { ...p, poNumber, status: 'Generated' } : p
      )
    }));
    return { ...po, poNumber, status: 'Generated' };
  };

  const updatePurchaseOrder = (id, updates) => {
    setData(prev => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map(po =>
        po.id === id ? { ...po, ...updates } : po
      )
    }));
  };

  const deletePurchaseOrder = (id) => {
    const po = data.purchaseOrders.find(p => p.id === id);
    const hasInvoice = data.invoices.some(inv => inv.poId === id);
    if (hasInvoice) {
      throw new Error('Cannot delete PO with linked invoices');
    }
    if (po && ['Partially Received', 'Completed'].includes(po.status)) {
      throw new Error('Cannot delete PO after GRN process has started');
    }
    setData(prev => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.filter(p => p.id !== id)
    }));
  };

  const addGRN = (grn) => {
    const newGRN = {
      ...grn,
      id: `GRN${String(data.grns.length + 1).padStart(5, '0')}`,
      grnNumber: `GRN-${new Date().getFullYear()}-${String(data.grns.length + 1).padStart(4, '0')}`,
      grnDate: new Date().toISOString().split('T')[0]
    };
    setData(prev => ({
      ...prev,
      grns: [...prev.grns, newGRN]
    }));

    const po = data.purchaseOrders.find(p => p.id === grn.poId);
    if (po) {
      const allGRNsForPO = [...data.grns.filter(g => g.poId === grn.poId), newGRN];
      const totalReceived = {};
      allGRNsForPO.forEach(g => {
        g.items.forEach(item => {
          totalReceived[item.productId] = (totalReceived[item.productId] || 0) + item.acceptedQty;
        });
      });

      const allItemsFullyReceived = po.items.every(item =>
        totalReceived[item.productId] >= item.quantity
      );

      updatePurchaseOrder(grn.poId, {
        status: allItemsFullyReceived ? 'Completed' : 'Partially Received'
      });
    }
    return newGRN;
  };

  const addInvoice = (invoice) => {
    const newInvoice = {
      ...invoice,
      id: `INV${String(data.invoices.length + 1).padStart(5, '0')}`,
      status: 'Verified'
    };
    setData(prev => ({
      ...prev,
      invoices: [...prev.invoices, newInvoice]
    }));
    return newInvoice;
  };

  const updateInvoice = (id, updates) => {
    setData(prev => ({
      ...prev,
      invoices: prev.invoices.map(inv =>
        inv.id === id ? { ...inv, ...updates } : inv
      )
    }));
  };

  const addPayment = (payment) => {
    const newPayment = {
      ...payment,
      id: `PAY${String(data.payments.length + 1).padStart(5, '0')}`,
      paymentDate: new Date().toISOString().split('T')[0]
    };
    setData(prev => ({
      ...prev,
      payments: [...prev.payments, newPayment]
    }));

    const invoice = data.invoices.find(inv => inv.id === payment.invoiceId);
    if (invoice) {
      const totalPaid = [...data.payments.filter(p => p.invoiceId === payment.invoiceId), newPayment]
        .reduce((sum, p) => sum + p.amount, 0);
      updateInvoice(payment.invoiceId, {
        status: totalPaid >= invoice.totalAmount ? 'Paid' : 'Partially Paid'
      });
    }
  };

  const addPurchaseRequest = (pr) => {
    const currentDate = new Date();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);
    const existingPRs = (data.purchaseRequests || []);
    // All PRs (including Draft) get a sequential PR number
    const numberedPRs = existingPRs.filter(p => p.prNumber);
    const seq = numberedPRs.length + 1;
    const newPR = {
      ...pr,
      id: `PR${String(existingPRs.length + 1).padStart(5, '0')}`,
      prNumber: `PR / ${month}${year} / ${String(seq).padStart(4, '0')}`,
      prDate: currentDate.toISOString().split('T')[0],
      status: pr.status || 'Pending'
    };
    setData(prev => ({
      ...prev,
      purchaseRequests: [...(prev.purchaseRequests || []), newPR]
    }));
    return newPR;
  };

  // Batch-create multiple PRs (used for split generation — each group becomes its own PR)
  const addPurchaseRequests = (prs) => {
    const currentDate = new Date();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);
    const existingPRs = data.purchaseRequests || [];
    const numberedCount = existingPRs.filter(p => p.prNumber).length;
    const newPRs = prs.map((pr, idx) => {
      const seq = numberedCount + idx + 1;
      return {
        ...pr,
        id: `PR${String(existingPRs.length + idx + 1).padStart(5, '0')}`,
        prNumber: `PR / ${month}${year} / ${String(seq).padStart(4, '0')}`,
        prDate: currentDate.toISOString().split('T')[0],
        status: pr.status || 'Pending'
      };
    });
    setData(prev => ({
      ...prev,
      purchaseRequests: [...(prev.purchaseRequests || []), ...newPRs]
    }));
    return newPRs;
  };

  // Merge multiple PRs into one new PR; old PRs get status 'Merged'
  const mergePurchaseRequests = (prIds) => {
    const existingPRs = data.purchaseRequests || [];
    const prs = existingPRs.filter(pr => prIds.includes(pr.id));
    if (prs.length < 2) return null;

    const allItems = prs.flatMap(pr => pr.items || []);

    const groupMap = {};
    allItems.forEach(item => {
      const key = `${item.vendorId}_${item.vendorLocationId}_${item.billingLocationId}_${item.shippingLocationId}`;
      if (!groupMap[key]) {
        groupMap[key] = {
          vendorId: item.vendorId, vendorName: item.vendorName,
          vendorLocation: item.vendorLocation, vendorLocationId: item.vendorLocationId,
          billingLocationId: item.billingLocationId, billingLocationName: item.billingLocationName,
          shippingLocationId: item.shippingLocationId, shippingLocationName: item.shippingLocationName,
          items: []
        };
      }
      groupMap[key].items.push(item);
    });

    const groups = Object.values(groupMap).map(g => {
      const items = g.items.map(item => ({
        productId: item.productId, productName: item.productName, brand: item.brand,
        modelNumber: item.modelNumber, quantity: item.quantity, rate: item.rate,
        discount: item.discount || 0,
        amount: item.quantity * item.rate * (1 - (item.discount || 0) / 100),
        hsnCode: item.hsnCode, gstPercentage: item.gstPercentage
      }));
      const subtotal = items.reduce((s, i) => s + i.amount, 0);
      const totalQty = items.reduce((s, i) => s + i.quantity, 0);
      const tax = items.reduce((s, i) => s + (i.amount * i.gstPercentage / 100), 0);
      return { ...g, items, totalQuantity: totalQty, subtotal, tax, totalAmount: subtotal + tax };
    });

    const totalAmount = groups.reduce((s, g) => s + g.totalAmount, 0);

    const currentDate = new Date();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);
    const numberedPRs = existingPRs.filter(p => p.prNumber);
    const seq = numberedPRs.length + 1;

    const newPR = {
      id: `PR${String(existingPRs.length + 1).padStart(5, '0')}`,
      prNumber: `PR / ${month}${year} / ${String(seq).padStart(4, '0')}`,
      prDate: currentDate.toISOString().split('T')[0],
      status: 'Pending',
      billingLocationId: prs[0].billingLocationId,
      shippingLocationId: prs[0].shippingLocationId,
      items: allItems,
      groups,
      totalAmount,
      totalItems: allItems.length,
      poCount: groups.length,
      mergedFrom: prIds
    };

    setData(prev => ({
      ...prev,
      purchaseRequests: [
        ...(prev.purchaseRequests || []).map(pr =>
          prIds.includes(pr.id)
            ? { ...pr, status: pr.status === 'Draft' ? 'Pending' : 'Merged' }
            : pr
        ),
        newPR
      ]
    }));
    return newPR;
  };

  // Convert a PR's groups into POs; assign PR number if Draft; mark PR as Complete
  const convertPRtoPos = (prId) => {
    const pr = (data.purchaseRequests || []).find(p => p.id === prId);
    if (!pr || !pr.groups || pr.groups.length === 0) return [];

    const currentDate = new Date();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);

    const prNumber = pr.prNumber;

    const existingPOCount = data.purchaseOrders.length;
    const existingNumberedPOCount = data.purchaseOrders.filter(p => p.poNumber).length;

    const newPOs = pr.groups.map((group, idx) => {
      const seq = existingNumberedPOCount + idx + 1;
      return {
        ...group,
        id: `PO${String(existingPOCount + idx + 1).padStart(5, '0')}`,
        poNumber: `PO / ${month}${year} / ${String(seq).padStart(4, '0')}`,
        poDate: currentDate.toISOString().split('T')[0],
        status: 'Generated',
        prId,
        prNumber: pr.prNumber,
        paymentTerms: pr.paymentTerms || group.paymentTerms || null
      };
    });

    setData(prev => ({
      ...prev,
      purchaseOrders: [...prev.purchaseOrders, ...newPOs],
      purchaseRequests: (prev.purchaseRequests || []).map(p =>
        p.id === prId ? { ...p, status: 'Complete', prNumber } : p
      )
    }));
    return newPOs;
  };

  // ─── Cancel a single PR line item ──────────────────────────────────────
  const cancelPRItem = (prId, itemId) => {
    setData(prev => {
      const purchaseRequests = (prev.purchaseRequests || []).map(pr => {
        if (pr.id !== prId) return pr;
        const items = (pr.items || []).map(item => {
          const iid = item.id ?? item.productId;
          if (iid !== itemId) return item;
          return { ...item, item_status: 'Cancelled' };
        });
        return { ...pr, items, status: derivePRStatus(items, pr.status) };
      });
      return { ...prev, purchaseRequests };
    });
  };

  // ─── PR status derivation from item statuses ───────────────────────────
  const derivePRStatus = (items, currentStatus) => {
    if (!items || items.length === 0) return currentStatus || 'Open';
    const active = items.filter(i => i.item_status !== 'Cancelled');
    if (active.length === 0) return 'Cancelled';
    const totalGen = active.reduce((s, i) => s + (Number(i.po_generated_qty) || 0), 0);
    if (active.every(i => i.item_status === 'PO Generated')) return 'Completed';
    if (totalGen > 0) return 'Partially PO Generated';
    return 'Open';
  };

  // ─── Generate one PO per vendor/address group from selected PR items ──
  // selections: [{ itemId, currentPOQty }]
  // paymentTerms: optional override, otherwise PR.paymentTerms is used
  const addPartialPOFromPRItems = (prId, selections, paymentTerms) => {
    const pr = (data.purchaseRequests || []).find(p => p.id === prId);
    if (!pr) return [];

    const itemMap = {};
    (pr.items || []).forEach(it => { itemMap[it.id ?? it.productId] = it; });

    // Build groups by vendor + vendorLocation + billing + shipping
    const groups = {};
    selections.forEach(sel => {
      const item = itemMap[sel.itemId];
      if (!item) return;
      if (item.item_status === 'Cancelled') return;
      const qty = Number(sel.currentPOQty) || 0;
      if (qty <= 0) return;
      const reqQty = Number(item.requested_qty ?? item.quantity) || 0;
      const remaining = reqQty - (Number(item.po_generated_qty) || 0);
      const useQty = Math.min(qty, remaining);
      if (useQty <= 0) return;
      const key = `${item.vendorId}_${item.vendorLocationId}_${item.billingLocationId}_${item.shippingLocationId}`;
      if (!groups[key]) {
        groups[key] = {
          vendorId: item.vendorId, vendorName: item.vendorName,
          vendorLocation: item.vendorLocation, vendorLocationId: item.vendorLocationId,
          billingLocationId: item.billingLocationId, billingLocationName: item.billingLocationName,
          shippingLocationId: item.shippingLocationId, shippingLocationName: item.shippingLocationName,
          items: [], _consumed: {}
        };
      }
      groups[key].items.push({
        productId: item.productId, productName: item.productName,
        brand: item.brand, modelNumber: item.modelNumber,
        unit: item.unit || 'Piece',
        quantity: useQty, rate: item.rate,
        discount: item.discount || 0,
        amount: useQty * Number(item.rate || 0) * (1 - (item.discount || 0) / 100),
        hsnCode: item.hsnCode, gstPercentage: Number(item.gstPercentage) || 0,
        warranty: item.warranty || ''
      });
      groups[key]._consumed[sel.itemId] = (groups[key]._consumed[sel.itemId] || 0) + useQty;
    });

    const groupList = Object.values(groups);
    if (groupList.length === 0) return [];

    const currentDate = new Date();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    const year = String(currentDate.getFullYear()).slice(-2);
    const dateStr = currentDate.toISOString().split('T')[0];

    const existingPOCount = data.purchaseOrders.length;
    const existingNumberedPOCount = data.purchaseOrders.filter(p => p.poNumber).length;

    const newPOs = groupList.map((g, idx) => {
      const items = g.items;
      const subtotal = items.reduce((s, i) => s + i.amount, 0);
      const totalQty = items.reduce((s, i) => s + i.quantity, 0);
      const tax = items.reduce((s, i) => s + (i.amount * i.gstPercentage / 100), 0);
      const { _consumed, ...rest } = g;
      return {
        ...rest,
        id: `PO${String(existingPOCount + idx + 1).padStart(5, '0')}`,
        poNumber: `PO / ${month}${year} / ${String(existingNumberedPOCount + idx + 1).padStart(4, '0')}`,
        poDate: dateStr,
        status: 'Generated',
        items, totalQuantity: totalQty, subtotal, tax, totalAmount: subtotal + tax,
        prId: pr.id, prNumber: pr.prNumber,
        source_pr_id: pr.id, source_pr_number: pr.prNumber,
        paymentTerms: paymentTerms || pr.paymentTerms || null
      };
    });

    // Aggregate consumed qty per item across all groups
    const consumedByItem = {};
    groupList.forEach(g => {
      Object.entries(g._consumed).forEach(([iid, q]) => {
        consumedByItem[iid] = (consumedByItem[iid] || 0) + q;
      });
    });

    setData(prev => {
      const purchaseRequests = (prev.purchaseRequests || []).map(p => {
        if (p.id !== prId) return p;
        const items = (p.items || []).map(item => {
          const iid = item.id ?? item.productId;
          const reqQty = Number(item.requested_qty ?? item.quantity) || 0;
          const newGen = (Number(item.po_generated_qty) || 0) + (consumedByItem[iid] || 0);
          const pending = Math.max(0, reqQty - newGen);
          let item_status = item.item_status || 'Pending';
          if (item_status !== 'Cancelled') {
            if (newGen >= reqQty && reqQty > 0) item_status = 'PO Generated';
            else if (newGen > 0) item_status = 'Partially PO Generated';
            else item_status = 'Pending';
          }
          return { ...item, requested_qty: reqQty, po_generated_qty: newGen, pending_qty: pending, item_status };
        });
        const generatedPOs = [
          ...(p.generatedPOs || []),
          ...newPOs.map(po => ({
            id: po.id, poNumber: po.poNumber, poDate: po.poDate,
            totalAmount: po.totalAmount, vendorName: po.vendorName,
            itemCount: po.items.length
          }))
        ];
        return { ...p, items, generatedPOs, status: derivePRStatus(items, p.status) };
      });

      return {
        ...prev,
        purchaseOrders: [...prev.purchaseOrders, ...newPOs],
        purchaseRequests
      };
    });
    return newPOs;
  };

  const updatePurchaseRequest = (id, updates) => {
    setData(prev => ({
      ...prev,
      purchaseRequests: (prev.purchaseRequests || []).map(pr =>
        pr.id === id ? { ...pr, ...updates } : pr
      )
    }));
  };

  const deletePurchaseRequest = (id) => {
    setData(prev => ({
      ...prev,
      purchaseRequests: (prev.purchaseRequests || []).filter(pr => pr.id !== id)
    }));
  };

  const updateTrackerEntry = (poId, section, updates) => {
    setData(prev => ({
      ...prev,
      trackerEntries: {
        ...prev.trackerEntries,
        [poId]: {
          ...(prev.trackerEntries[poId] || {}),
          [section]: {
            ...((prev.trackerEntries[poId] || {})[section] || {}),
            ...updates
          }
        }
      }
    }));
  };

  const resetData = () => {
    setData(initialData);
  };

  return (
    <ERPContext.Provider
      value={{
        data,
        addCompanyLocation,
        updateCompanyLocation,
        deleteCompanyLocation,
        addProduct,
        updateProduct,
        deleteProduct,
        addVendor,
        updateVendor,
        deleteVendor,
        addVendorProductMapping,
        updateVendorProductMapping,
        deleteVendorProductMapping,
        addPurchaseOrder,
        generatePONumber,
        updatePurchaseOrder,
        deletePurchaseOrder,
        addPurchaseRequest,
        addPurchaseRequests,
        mergePurchaseRequests,
        convertPRtoPos,
        addPartialPOFromPRItems,
        cancelPRItem,
        paymentTermsSummary,
        computeDueDate,
        updatePurchaseRequest,
        deletePurchaseRequest,
        addGRN,
        addInvoice,
        updateInvoice,
        addPayment,
        updateTrackerEntry,
        resetData
      }}
    >
      {children}
    </ERPContext.Provider>
  );
};
