# ERP Purchase Module

## Overview
An ERP-style Purchase Module for managing end-to-end procurement lifecycle, including products, vendors, purchase requests, purchase orders (POs), goods receipts (GRN), invoices, and payments.

## Architecture
- **Frontend**: React 19 + CRACO + Tailwind CSS + Shadcn UI (port 5000)
- **Backend**: FastAPI + Motor/MongoDB (port 8000, optional)
- **State**: React Context API with localStorage persistence

## Project Structure
```
frontend/           # React app (CRACO-based)
  src/
    components/     # Shared UI components (Shadcn)
    context/        # ERPContext.js - global state with localStorage
    pages/          # ERP module pages (Dashboard, Products, Vendors, etc.)
    hooks/          # Custom hooks
    lib/            # Utility functions
backend/            # FastAPI Python server
  server.py         # Main FastAPI app with MongoDB support
  requirements.txt  # Python dependencies
```

## Running the App
- **Frontend workflow**: `cd frontend && npm start` (port 5000, webview)
- **Backend** (optional): `cd backend && uvicorn server:app --host localhost --port 8000`

## Key Notes
- Frontend uses localStorage via ERPContext for all ERP data - works without MongoDB
- Backend MongoDB connection is gracefully optional (falls back if unavailable)
- CRACO configured to allow all hosts for Replit proxy compatibility
- npm used instead of yarn due to environment compatibility
- `emergentintegrations` package removed from requirements.txt (unavailable on pip)
- ajv upgraded to v8 to fix compatibility with webpack/ajv-keywords

## Module Capabilities (current)
- **Vendor Product Mapping**: per-vendor item name/SKU, HSN, GST%, unit, warranty, payment terms,
  credit days, last purchase rate, validity window, preferred-vendor flag, status (Active/Inactive).
- **Purchase Request**:
  - Vendor dropdown auto-sorts: Preferred → cheapest → shortest lead time; inactive items hidden.
  - Auto-fill HSN/GST/Unit/Make/Warranty/SKU from mapping overrides (fallback to product).
  - Payment terms support Slots / Credit / Hybrid via shared `PaymentTermsConfig` component.
  - Item-level lifecycle: `requested_qty`, `po_generated_qty`, `pending_qty`, `item_status`.
  - Detail view exposes per-item checkbox + Current PO Qty + Generate Partial PO action,
    grouping selections by Vendor + Vendor Location + Billing + Shipping.
  - PR-level status auto-derived: Open → Partially PO Generated → Completed → Cancelled.
- **Purchase Order**:
  - JeroByte-style PDF layout (PODetailView): supplier/bill-to/ship-to, items w/ Disc + GST + Per,
    HSN tax breakup with intra/inter-state IGST detection, payment-schedule narration.
  - PO list + Reports show Source PR# and a Payment Terms summary chip.
- **Send PO Dialog**: pre-fills payment schedule from the PO's `paymentTerms`
  (slots / credit / hybrid) and surfaces a single human-readable summary line.

## Shared Helpers (ERPContext)
- `paymentTermsSummary(pt)` — single-line description for any payment-terms object.
- `computeDueDate(poDate, days)` — adds N days to PO date.
- `cancelPRItem(prId, itemId)` — line-level cancellation; refreshes PR status.
- `addPartialPOFromPRItems(prId, selections, paymentTerms)` — creates one PO per
  Vendor + VendorLocation + Billing + Shipping group; updates per-item generated/pending qty.

## Deployment
- Type: Static site
- Build: `cd frontend && npm install --legacy-peer-deps && npm run build`
- Public Dir: `frontend/build`
