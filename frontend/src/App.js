import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ERPProvider } from './context/ERPContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Products } from './pages/Products';
import { Vendors } from './pages/Vendors';
import { VendorProducts } from './pages/VendorProducts';
import { VendorMapping } from './pages/VendorMapping';
import { PurchaseRequest } from './pages/PurchaseRequest';
import { PurchaseOrders } from './pages/PurchaseOrders';
import { GRN } from './pages/GRN';
import { Accounts } from './pages/Accounts';
import { PurchaseTracker } from './pages/PurchaseTracker';
import { VendorLedger } from './pages/VendorLedger';
import { POReports } from './pages/POReports';
import { POLedger } from './pages/POLedger';
import MasterModule from './pages/MasterModule';
import { Toaster } from './components/ui/sonner';

function App() {
  return (
    <ERPProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="vendors" element={<Vendors />} />
            <Route path="vendor-products" element={<VendorProducts />} />
            <Route path="vendor-mapping" element={<VendorMapping />} />
            <Route path="purchase-request" element={<PurchaseRequest />} />
            <Route path="purchase-orders" element={<PurchaseOrders />} />
            <Route path="grn" element={<GRN />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="purchase-tracker" element={<PurchaseTracker />} />
            <Route path="vendor-ledger" element={<VendorLedger />} />
            <Route path="po-ledger" element={<POLedger />} />
            <Route path="po-reports" element={<POReports />} />
            <Route path="master-module" element={<MasterModule />} />
          </Route>
        </Routes>
        <Toaster position="top-right" />
      </BrowserRouter>
    </ERPProvider>
  );
}

export default App;
