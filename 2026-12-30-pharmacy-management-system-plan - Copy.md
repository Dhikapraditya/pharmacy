# Pharmacy Management System — Architecture & Implementation Plan

**Course:** Rekayasa Perangkat Lunak (Software Engineering) — Tugas Besar  
**Target Deadline:** Saturday, 2 January 2027 (Submission via Edlink: Report + Source Code `.zip`/`.rar`)  
**Team Size:** 4–5 Members  
**Database:** MySQL 8 (`pharmacy_db`, managed via DBeaver)  
**Stack:** Next.js (React + TypeScript) Frontend · Node.js + Express + TypeScript REST API Backend · MySQL 8  

> **Document Purpose:** Single source of truth for the development team. Contains the requirement analysis, database audit & migration plan, system architecture, data flows, RBAC matrix, UI/UX plan, REST API contract, business rules, testing strategy, 4–5 person work breakdown, and P0/P1/P2 roadmap.  
> **Scope Boundary:** This document is a planning and architecture artifact. No application code is generated here.

---

## A. Project Overview

### A.1 Project Description
A web-based **Pharmacy Management System** integrating **Module A (Inventory Management)** and **Module C (Sales Management)** on a single shared MySQL 8 database and Express TypeScript backend. Unlike disconnected CRUD screens, every sale (in-store POS or online storefront) directly reserves/deducts batch-level inventory using **FEFO (First Expired, First Out)**, and every administrative report aggregates real transactional data.

### A.2 Objectives
1. **Academic Compliance:** Satisfy all required items in Module A (A1–A14) and Module C (C1–C16) from `RPL-T-TUBES-2026-1 kelas B.pdf`, plus produce the 6 required report artifacts (4a–4f).
2. **Bonus-Criteria Engineering:** Deliver a web-based GUI (bonus over console), FEFO batch allocation, Android smartphone browser QR/barcode scanning for cashiers, and an integrated customer online storefront.
3. **Data Integrity:** Ensure atomic transactions, zero negative stock, batch/expiry traceability, and backend-enforced RBAC.

### A.3 Requirement Origin Classification

| Category | Definition | Examples |
|---|---|---|
| **Assignment Requirements** | Explicitly mandated by `RPL-T-TUBES-2026-1 kelas B.pdf` | Module A (A1–A14), Module C (C1–C16), 4–5 team roles, report artifacts 4a–4f, Jan 2, 2027 deadline |
| **Product Requirements** | Defined by the team to make the system cohesive & usable | 4 user roles (+ Pharmacist/Warehouse distinction), Android camera QR scanning, online storefront with reservation |
| **Technical Recommendations** | Architecture & engineering safeguards added during audit | `reserved_qty` for online orders, `users`–`customers` 1:1 link, idempotency keys, configurable tax in `app_settings`, `html5-qrcode` |
| **Optional Enhancements (P2)** | Valuable features deferred if time runs short | Customer credit installments, multi-courier tracking, advanced analytics charts |

### A.4 Target Users
1. **Administrator (`admin`):** Full system oversight, master data, user/customer management, promotions, system settings, and reports.
2. **Pharmacist / Inventory Staff (`pharmacist`, `warehouse`):** Day-to-day inventory (receipts, batches, expiry, transfers, opname, adjustments) and prescription verification (`pharmacist`).
3. **Cashier (`cashier`):** Mobile-friendly POS, Android QR/barcode scanning, cart, discounts, payments, receipts, and own sales history.
4. **Customer (`customer`):** Public storefront browsing, registration/login, cart, voucher application, online checkout, order tracking, and profile/address management.

### A.5 Key Assumptions & Consequences
1. **Module B (Purchasing) is Out of Scope:** Goods enter inventory via `stock_receipts` (direct supplier receipt) rather than a full Purchase Order / Supplier Invoice / Accounts Payable workflow. *Consequence:* Reports show purchase cost from `stock_receipt_items.buy_price` and `items.buy_price`, not supplier payables.
2. **Base Unit Storage:** All `stock_balances` and `stock_movements` store quantities in the smallest unit (e.g., `tablet`, `bottle`). `item_units.qty_in_base` converts selling packages (`strip` = 10, `box` = 100). *Consequence:* Selling 1 box deducts `100` base units across FEFO batches.
3. **Global Min/Max Stock:** `items.min_stock` and `items.max_stock` apply to total stock across all warehouses (matching `v_stock`). *Consequence:* Alerts trigger on total company stock; per-warehouse stock is viewed separately.
4. **Configurable Tax Rate:** Default tax is `11.00%` (PPN reference), stored in `app_settings` and snapshotted onto `sales.tax_rate` at transaction time. *Consequence:* Changing the tax rate later never alters historical receipts.
5. **No Live Payment Gateway / Third-Party Marketplace:** Payment methods (`cash`, `transfer`, `qris`, `card`) are recorded in `payments`; online `transfer`/`qris` orders require staff verification (`pending` → `verified`) rather than live Midtrans/Xendit webhooks.

### A.6 Out-of-Scope Features
- Module B (Purchasing: Purchase Orders, Supplier Invoices, Accounts Payable).
- Third-party marketplace integrations (Tokopedia, Shopee).
- Live payment gateway webhooks or courier API integrations (JNE/J&T live tracking).
- Automated BPOM/regulatory e-reporting.

---

## B. Requirement Analysis

### B.1 Functional & Non-Functional Requirements

**Functional Requirements:** Covered in detail by Module A (A1–A14) and Module C (C1–C16) in the Traceability Matrix (Section B.3).

**Non-Functional Requirements:**
- **NFR-1 (Atomicity & Concurrency):** All stock-changing transactions (POS sale, online reservation, receipt, transfer, opname post, return) must execute inside a single MySQL ACID transaction with `SELECT ... FOR UPDATE` row locking.
- **NFR-2 (Security):** Passwords hashed with `bcrypt` (cost ≥ 10); JWT (HTTP-only cookie or Bearer token) with backend RBAC middleware on every route; strict customer data isolation (`customer_id` checked against authenticated user).
- **NFR-3 (Mobile POS Usability):** POS screen must be responsive down to `360px` width (Android portrait) with camera QR scanning (`html5-qrcode`) and a manual barcode/code fallback.
- **NFR-4 (Performance):** Barcode lookup (`GET /api/v1/items/barcode/:code`) must respond in `< 200ms` via indexed `item_units.barcode`.
- **NFR-5 (Auditability):** `stock_movements` is append-only; completed sales, receipts, transfers, and adjustments cannot be hard-deleted.

### B.2 Core Use Cases
- **UC-01:** Staff registers medicine master data, packaging units, barcodes, and initial batch.
- **UC-02:** Warehouse staff records a stock receipt, creating/updating batches and increasing stock.
- **UC-03:** Cashier scans QR/barcode on Android POS, adds items, applies promo/tax, collects payment, deducts FEFO batches, and prints receipt.
- **UC-04:** Customer registers/logs in, browses catalog, applies voucher, places online order (reserving FEFO stock), and tracks delivery.
- **UC-05:** Pharmacist/Warehouse staff verifies online order payment/prescription, packs, ships (converting reserved stock to deducted movement), and marks delivered.
- **UC-06:** Staff performs stock opname, reviews physical vs. system variance, and posts stock adjustment.
- **UC-07:** Cashier/Admin processes a sales return (resellable returns restore stock; damaged returns do not).

### B.3 Requirement Traceability Matrix (Module A & Module C)

| ID | Assignment Requirement | DB Tables / Views | Backend Service & Endpoints | Frontend Pages / Components | Roles | Business Rules | Schema Status |
|---|---|---|---|---|---|---|---|
| **A1** | Master Data Barang | `items`, `item_units` | `itemService`: `GET/POST/PUT /items` | Inventory: Medicine List, Create/Edit Form | `admin`, `pharmacist` | Unique `code`; `max_stock >= min_stock` | **Partial** (needs `image_url`, `description`, timestamps) |
| **A2** | Kategori Barang | `categories`, `brands` | `masterService`: `GET/POST/PUT /categories`, `/brands` | Inventory: Categories & Brands | `admin`, `pharmacist` | Unique `name` | **Complete** |
| **A3** | Satuan Barang | `units`, `item_units` | `masterService`: `GET/POST /units`; `itemService` | Inventory: Units & Item Packaging Tab | `admin`, `pharmacist` | `qty_in_base > 0`; unique `(item_id, unit_id)` | **Complete** |
| **A4** | Barcode Barang | `item_units.barcode` | `itemService`: `GET /items/barcode/:code` | Inventory: QR/Barcode Generator; POS: Scanner | `admin`, `pharmacist`, `cashier` | Unique barcode per `item_unit` | **Complete** (QR payload standard needed) |
| **A5** | Manajemen Stok | `stock_balances`, `v_stock` | `stockService`: `GET /stock` | Inventory: Stock Overview, Per-Warehouse Stock | `admin`, `pharmacist`, `warehouse` | `qty >= 0`; `available = qty - reserved_qty` | **Partial** (needs `reserved_qty`) |
| **A6** | Stok Minimum | `items.min_stock`, `v_stock` | `reportService`: `GET /stock/alerts/low` | Admin/Inventory Dashboard: Low Stock Alert | `admin`, `pharmacist`, `warehouse` | Alert when `sellable_qty <= min_stock` | **Complete** |
| **A7** | Stok Maksimum | `items.max_stock`, `v_stock` | `reportService`: `GET /stock/alerts/over` | Inventory: Overstock indicator | `admin`, `pharmacist`, `warehouse` | Flag `OVER` when `total_qty > max_stock` | **Complete** |
| **A8** | Multi-gudang | `warehouses`, `stock_balances` | `warehouseService`: `GET/POST/PUT /warehouses` | Inventory: Warehouse Master & Filter | `admin`, `warehouse` | Stock tracked per `(warehouse_id, batch_id)` | **Complete** |
| **A9** | Mutasi Barang | `stock_transfers`, `stock_transfer_items`, `stock_movements` | `transferService`: `POST /stock/transfers` | Inventory: Stock Transfer Form & List | `admin`, `warehouse` | `from_wh <> to_wh`; atomic `-qty` & `+qty` | **Partial** (needs `status`/idempotency) |
| **A10** | Stock Opname | `stock_opnames`, `stock_opname_items` | `opnameService`: `POST /stock/opnames`, `/:id/post` | Inventory: Opname Count Sheet | `admin`, `warehouse`, `pharmacist` | `difference = physical - system`; post once | **Complete** |
| **A11** | Penyesuaian Stok | `stock_adjustments`, `stock_adjustment_items` | `adjustmentService`: `POST /stock/adjustments` | Inventory: Stock Adjustment Form | `admin`, `pharmacist`, `warehouse` | Mandatory `reason`; `qty_change <> 0` | **Complete** |
| **A12** | Riwayat Stok | `stock_movements` | `stockService`: `GET /stock/movements` | Inventory: Stock Movement Ledger | `admin`, `pharmacist`, `warehouse` | Append-only; filterable by date/item/wh | **Partial** (needs composite indexes) |
| **A13** | Barang Kedaluwarsa | `item_batches.expiry_date`, `v_expiring_batches` | `stockService`: `GET /stock/expiring` | Dashboard & Inventory: Expiry Alerts | `admin`, `pharmacist`, `warehouse`, `cashier` | Block sale if `expiry_date <= CURDATE()` | **Complete** |
| **A14** | Batch/Serial Number | `item_batches`, `sale_item_batches` | `stockService`: `GET /batches`, FEFO allocator | Inventory: Batch List; POS/Order: Batch allocation | `admin`, `pharmacist`, `warehouse` | Unique `(item_id, batch_no)`; FEFO order | **Complete** |
| **C1** | Master Pelanggan | `customers`, `customer_groups`, `users` | `customerService`: `GET/POST/PUT /customers` | Sales: Customer List; Storefront: Profile | `admin`, `cashier`, `customer` | Unique `code`; `customer` linked 1:1 to `users` | **Gap** (no `user_id`, `email`, addresses) |
| **C2** | POS (Point of Sale) | `sales`, `sale_items`, `sale_item_batches` | `posService`: `POST /sales/pos/checkout` | Cashier: Mobile-first POS Screen | `cashier`, `admin`, `pharmacist` | Atomic checkout + FEFO + payment | **Complete** |
| **C3** | Scan Barcode | `item_units.barcode` | `itemService`: `GET /items/barcode/:code` | Cashier POS: `html5-qrcode` Camera Modal | `cashier`, `admin`, `pharmacist` | Lookup only (no stock change on scan) | **Complete** |
| **C4** | Keranjang Penjualan | `sales(status='draft')`, `sale_items` | `posService` / `cartService`: `/cart` or local + draft | POS Cart Panel; Storefront `/cart` | `cashier`, `customer` | Validate qty <= available stock | **Partial** (needs customer cart table/session) |
| **C5** | Harga Jual | `item_units.sell_price`, `item_group_prices` | `pricingService` (used inside POS/Order) | Inventory: Pricing; Sales: Group Prices | `admin`, `cashier` | Group price overrides `item_units.sell_price` | **Complete** |
| **C6** | Diskon dan Promosi | `promotions`, `sales.promotion_id` | `promoService`: `POST /promotions/validate` | Sales: Promo CRUD; POS/Storefront: Voucher box | `admin`, `cashier`, `customer` | Backend validates dates, `min_purchase`, limits | **Partial** (needs `usage_limit`, `used_count`) |
| **C7** | Pajak Penjualan | `sales.tax_rate`, `sales.tax_amount`, `app_settings` | `pricingService` | POS & Checkout Summary; Settings Page | `admin`, `cashier`, `customer` | `tax = (subtotal - discount) * tax_rate / 100` | **Partial** (needs `app_settings` table) |
| **C8** | Multi-Metode Pembayaran | `payments` | `paymentService`: `POST /sales/:id/payments` | POS Payment Modal; Storefront Payment | `cashier`, `admin`, `customer` | Supports `cash`, `transfer`, `card`, `qris`, `other` | **Partial** (needs payment `status`) |
| **C9** | Penjualan Kredit | `sales.due_date`, `customers.credit_limit` | `posService` / `paymentService` | POS: Credit Toggle + Customer Select | `cashier`, `admin` | Requires `customer_id`, `due_date`, `<= credit_limit` | **Complete** |
| **C10** | Piutang Pelanggan | `v_receivables`, `payments` | `receivableService`: `GET /receivables`, `POST /payments` | Sales: Receivables & Installment Page | `admin`, `cashier` | `balance = grand_total - paid - returned_debt` | **Complete** |
| **C11** | Retur Penjualan | `sales_returns`, `sales_return_items` | `returnService`: `POST /sales/:id/returns` | Sales: Return Modal/Page | `admin`, `cashier`, `pharmacist` | `qty <= sold - prev_returned`; resellable only `+qty` | **Complete** |
| **C12** | Cetak Struk | `sales`, `sale_items`, `payments` | `salesService`: `GET /sales/:id/receipt` | POS/Sales: Printable Receipt (`@media print`) | `cashier`, `admin`, `customer` | Shows invoice, items, tax, discount, change | **Complete** |
| **C13** | Penjualan Online | `sales(channel='online')`, `customers` | `orderService`: `POST /orders`, `GET /orders/my` | Public Storefront + Customer Dashboard | `customer` | Blocks `narcotic_psychotropic`; reserves stock | **Gap** (needs reservation + prescription check) |
| **C14** | Sales Order | `sales(channel='sales_order'|'online')` | `orderService`: `GET/PATCH /orders/:id/status` | Sales: Orders Queue | `admin`, `pharmacist`, `warehouse` | Clear state machine before shipment | **Partial** (needs richer status enum) |
| **C15** | Pengiriman Barang | `shipments` | `shipmentService`: `POST/PATCH /orders/:id/shipment` | Sales: Shipment Modal; Customer: Tracking | `admin`, `warehouse`, `customer` | Deducts reserved stock on `shipped` | **Complete** |
| **C16** | Riwayat Penjualan | `sales`, `sale_items` | `salesService`: `GET /sales` | Sales: History Table (date/item/customer) | `admin`, `cashier`, `customer` | Customers see only their own `customer_id` | **Complete** |

---

## C. Database Architecture & Audit

### C.1 Audit of Existing `pharmacy_schema.sql`

#### What Remains Unchanged (Strong Foundations)
- **Master lookups:** `categories`, `brands`, `units`, `warehouses`, `customer_groups` — clean, normalized, unique constraints in place.
- **Packaging & pricing:** `items`, `item_units`, `item_group_prices` — base-unit conversion (`qty_in_base`) and per-unit barcodes/prices are well-modeled.
- **Batch & ledger core:** `item_batches`, `stock_movements`, `trg_stock_movement`, `stock_opnames`, `stock_opname_items`, `stock_adjustments`, `stock_adjustment_items`, `sale_items`, `sale_item_batches`, `sales_returns`, `sales_return_items` — solid relational core.

#### Problems & Missing Structures Identified
1. **Customer Authentication Gap:** `users.role` only allows `'admin','pharmacist','cashier','warehouse'`. `customers` has no link to `users`, no `email`, and no `is_active`. Customers cannot register or log in without duplicating auth.
2. **Online Order Overselling Risk:** `stock_balances` has `qty` only, and the architecture doc deducts `stock_movements` at *shipping*. Without stock reservation, concurrent POS or online buyers can order the same stock before it ships.
3. **Incomplete `sales.status` State Machine:** `ENUM('draft','ordered','completed','cancelled')` cannot distinguish `pending_payment`, `paid`, `preparing`, `shipped`, `delivered`, and `refunded` for online orders.
4. **Online Prescription & Storefront Fields Missing:** `items` lacks `image_url` and `description` for the storefront. `sales` lacks `prescription_image_url`, `prescription_status`, and `verified_by` for pharmacist approval of prescription online orders.
5. **Payment Verification & Refunds:** `payments` has no `status` (`pending`, `verified`, `rejected`) for manual bank transfer/QRIS verification, and no `payment_type` (`payment`, `refund`).
6. **Promotion Abuse Prevention:** `promotions` lacks `usage_limit`, `used_count`, and `CHECK (ends_at > starts_at)`.
7. **Hardcoded Tax & Alert Thresholds:** `sales.tax_rate` defaults to `11.00` in DDL; there is no `app_settings` table for configurable tax rate or expiry alert window.
8. **Duplicate Posting & Polymorphic `ref_id`:** `stock_movements.ref_id` is polymorphic (cannot have a single FK). Without `idempotency_key` on `sales` / `stock_receipts` / `stock_transfers` / `stock_adjustments` and `UNIQUE` guards, double-clicks can create duplicate postings.
9. **Missing Customer Cart Persistence:** Customer storefront carts need either a `cart_items` table or `sales(status='draft', channel='online')`. A dedicated `cart_items` table is cleaner because a draft `sales` row should not generate a `sale_no` before checkout.
10. **Missing Indexes & Timestamps:** Missing composite indexes on `stock_movements(warehouse_id, batch_id, created_at)`, `stock_movements(movement_type, ref_id)`, `sales(channel, status, created_at)`, and `item_batches(expiry_date)`.

### C.2 Proposed Schema Changes (Migration `002_audit_improvements.sql`)
1. **Extend `users`:** Add `'customer'` to `role` ENUM; add `email VARCHAR(120) UNIQUE`, `created_at`, `updated_at`.
2. **Extend `customers`:** Add `user_id INT NULL UNIQUE REFERENCES users(id)`, `email VARCHAR(120)`, `created_at`. (Walk-in POS customers have `user_id = NULL`; registered online customers have `user_id` set 1:1). Add `customer_addresses` table for multiple saved delivery addresses.
3. **Add `app_settings`:** `(setting_key VARCHAR(50) PK, setting_value VARCHAR(255), updated_at)` seeded with `tax_rate = '11.00'`, `expiry_alert_days = '90'`.
4. **Extend `items`:** Add `description TEXT`, `image_url VARCHAR(255)`, `created_at`, `updated_at`.
5. **Extend `stock_balances`:** Add `reserved_qty INT NOT NULL DEFAULT 0` with `CHECK (reserved_qty >= 0 AND reserved_qty <= qty)`. Available sellable stock = `qty - reserved_qty`.
6. **Extend `promotions`:** Add `usage_limit INT NULL`, `used_count INT NOT NULL DEFAULT 0`, `CHECK (discount_value > 0)`, `CHECK (ends_at > starts_at)`.
7. **Extend `sales`:**
   - Update `status` ENUM to `('draft','pending_payment','paid','preparing','shipped','delivered','completed','cancelled','refunded')`.
   - Add `prescription_status ENUM('not_required','pending_verification','approved','rejected') NOT NULL DEFAULT 'not_required'`, `prescription_image_url VARCHAR(255)`, `verified_by INT NULL REFERENCES users(id)`, `idempotency_key VARCHAR(64) UNIQUE`, `shipping_address VARCHAR(255)`.
8. **Extend `payments`:** Add `payment_type ENUM('payment','refund') NOT NULL DEFAULT 'payment'`, `status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'verified'`, `proof_image_url VARCHAR(255)`, `verified_by INT NULL REFERENCES users(id)`.
9. **Add `cart_items`:** `(id, customer_id FK, item_unit_id FK, qty, updated_at)` with `UNIQUE(customer_id, item_unit_id)` for persistent customer storefront carts.
10. **Add Indexes & Idempotency:** Add `idempotency_key VARCHAR(64) UNIQUE` on `stock_receipts`, `stock_transfers`, `stock_adjustments`; add indexes on `stock_movements(warehouse_id, batch_id, created_at)`, `stock_movements(movement_type, ref_id)`, `sales(channel, status, created_at)`, and `item_batches(expiry_date)`.
11. **Update Views (`v_stock`, `v_receivables`):** Update `v_stock` to expose `reserved_qty` and `available_qty = sellable_qty - reserved_qty`. Update `v_receivables` to only count `payments.status = 'verified' AND payment_type = 'payment'`.

### C.3 Updated Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o| customers : "1:1 (role=customer)"
    customer_groups ||--o{ customers : "classifies"
    customers ||--o{ customer_addresses : "has"
    customers ||--o{ cart_items : "holds"
    customers ||--o{ sales : "places"

    categories ||--o{ items : "categorizes"
    brands ||--o{ items : "brands"
    units ||--o{ items : "base_unit"
    items ||--o{ item_units : "packaging"
    units ||--o{ item_units : "unit"
    items ||--o{ item_batches : "lots"

    customer_groups ||--o{ item_group_prices : "group_price"
    item_units ||--o{ item_group_prices : "priced_for"

    warehouses ||--o{ stock_balances : "stores"
    item_batches ||--o{ stock_balances : "qty & reserved_qty"
    warehouses ||--o{ stock_movements : "ledger"
    item_batches ||--o{ stock_movements : "ledger"
    users ||--o{ stock_movements : "actor"

    stock_receipts ||--o{ stock_receipt_items : "contains"
    stock_transfers ||--o{ stock_transfer_items : "contains"
    stock_opnames ||--o{ stock_opname_items : "counts"
    stock_opnames ||--o| stock_adjustments : "generates"
    stock_adjustments ||--o{ stock_adjustment_items : "adjusts"

    promotions ||--o{ sales : "discounts"
    warehouses ||--o{ sales : "fulfills"
    users ||--o{ sales : "cashier/creator"
    sales ||--o{ sale_items : "lines"
    item_units ||--o{ sale_items : "sold_unit"
    sale_items ||--o{ sale_item_batches : "FEFO_batches"
    item_batches ||--o{ sale_item_batches : "allocated"
    sales ||--o{ payments : "paid_by"
    sales ||--o| shipments : "shipped_via"
    sales ||--o{ sales_returns : "returned_in"
    sales_returns ||--o{ sales_return_items : "return_lines"
    sale_item_batches ||--o{ sales_return_items : "references"
```

### C.4 Database Transaction & Concurrency Strategy
- **Pool:** `mysql2/promise` connection pool (`connectionLimit: 10`, `namedPlaceholders: false`, `decimalNumbers: true`).
- **Transaction Helper (`withTransaction`):** Acquires a connection from the pool, runs `BEGIN`, passes `conn` to service callback, runs `COMMIT` on success or `ROLLBACK` on any error, and always `conn.release()` in `finally`.
- **Deadlock & Race Prevention:** Any operation touching `stock_balances` must lock rows with `SELECT warehouse_id, batch_id, qty, reserved_qty FROM stock_balances WHERE ... ORDER BY warehouse_id, batch_id FOR UPDATE` *before* validating available stock or inserting into `stock_movements`.
- **Trigger Behavior:** `trg_stock_movement` (`AFTER INSERT ON stock_movements`) atomically updates `stock_balances.qty`. If a deduction violates `chk_no_negative_stock (qty >= 0)`, MySQL throws error `3819`, rolling back the entire transaction.

---

## D. System Architecture

### D.1 Technology Stack & Layer Responsibilities
We keep the team's intended **Next.js + Express REST API + MySQL 8** architecture (single backend in Express; Next.js is strictly the frontend/SSR UI, never connecting to MySQL directly).

```mermaid
flowchart LR
    subgraph Clients
        A[Android Browser / Cashier POS]
        B[Desktop Browser / Admin & Staff]
        C[Customer Browser / Storefront]
    end
    subgraph Frontend ["Next.js (React + TypeScript)"]
        UI[App Router Pages & Components]
        QR[html5-qrcode Scanner]
        API_CLIENT[Shared Axios/Fetch Client]
    end
    subgraph Backend ["Node.js + Express + TypeScript"]
        MW[Auth, RBAC, Zod Validation, Error Middleware]
        CTRL[Controllers]
        SVC[Services: Inventory, FEFO, Sales, Online Orders]
        REPO[Repositories / MySQL2 Pool]
    end
    DB[(MySQL 8: pharmacy_db)]

    A --> UI
    B --> UI
    C --> UI
    UI --> API_CLIENT
    QR --> UI
    API_CLIENT -->|HTTPS REST JSON + JWT| MW
    MW --> CTRL --> SVC --> REPO --> DB
```

### D.2 Backend Modular Structure (`backend/src/`)
- `config/` — `env.ts`, `db.ts` (`mysql2/promise` pool + `withTransaction` helper).
- `middleware/` — `authenticate.ts` (JWT verify + `is_active` check), `authorize.ts` (RBAC role guard), `validate.ts` (Zod schema validator), `errorHandler.ts` (centralized HTTP error mapping).
- `modules/auth/` — Login, customer registration, `/me`.
- `modules/inventory/` — Items, categories, brands, units, warehouses, batches, receipts, transfers, opnames, adjustments, stock alerts.
- `modules/sales/` — Customers, customer groups, promotions, POS checkout, FEFO allocator service, payments, receivables, returns, online orders, shipments.
- `modules/reports/` — Dashboard KPIs, stock & sales reports.

### D.3 Frontend Structure (`frontend/src/`)
- `app/(public)/` — Storefront: `/`, `/catalog`, `/products/[id]`, `/promotions`, `/cart`, `/checkout`, `/login`, `/register`.
- `app/(customer)/` — Customer account: `/account`, `/account/orders`, `/account/orders/[id]`, `/account/addresses`.
- `app/(staff)/` — Protected staff portal with role-aware sidebar: `/dashboard`, `/pos`, `/inventory/*`, `/sales/*`, `/reports/*`, `/admin/users`.
- `lib/api.ts` — Shared typed HTTP client with JWT interceptor and uniform error toast handling.
- `components/` — Reusable UI primitives (`DataTable`, `StockBadge`, `BarcodeScannerModal`, `ReceiptPrintView`, `ProtectedRoute`).

### D.4 Authentication, Authorization & Security
- **Password Hashing:** `bcrypt.hash(password, 10)`.
- **Session/Token:** JWT signed with `JWT_SECRET` (expiry `24h`), stored in `httpOnly` cookie (or `Authorization: Bearer <token>` header for cross-origin local dev). Every authenticated request re-checks `users.is_active = TRUE` (or caches short-lived revocation) so deactivated accounts are blocked immediately.
- **Customer Isolation:** Customer endpoints (`/orders/my`, `/cart`, `/account/*`) derive `customer_id` exclusively from `req.user.customerId` on the backend—never trusting a `customer_id` from the request body/params.
- **Server-Side Totals:** Backend recalculates `unit_price`, `discount_total`, `tax_amount`, and `grand_total` from DB records; client-sent totals are ignored.
- **HTTPS for Android Camera:** Mobile browsers (`Chrome Android`) block `getUserMedia()` on non-HTTPS origins (except `localhost`). For local LAN testing on an Android phone, run Next.js via `ngrok` / `cloudflared` tunnel or local self-signed HTTPS (`next dev --experimental-https`).

---

## E. Data Flow and Business Processes

### E.1 DFD Level 0 (Context Diagram)
```mermaid
flowchart LR
    ADMIN[Administrator] -->|Master data, promos, users| SYS((Pharmacy Management System))
    SYS -->|KPIs, inventory & sales reports| ADMIN
    STAFF[Pharmacist / Warehouse] -->|Receipts, transfers, opname, verify orders| SYS
    SYS -->|Low-stock, expiry alerts, order queue| STAFF
    CASHIER[Cashier] -->|QR scan, POS cart, payment, returns| SYS
    SYS -->|Prices, FEFO allocation, printable receipt| CASHIER
    CUST[Customer] -->|Register, browse, cart, online order| SYS
    SYS -->|Catalog, order status, tracking| CUST
```

### E.2 DFD Level 1 (Core Processes & Data Stores)
```mermaid
flowchart TB
    ADMIN[Admin] --> P1[1.0 Master Data & Auth]
    STAFF[Pharmacist / Warehouse] --> P2[2.0 Stock In & Control]
    CASHIER[Cashier] --> P3[3.0 POS Sales & Returns]
    CUST[Customer] --> P4[4.0 Online Order & Fulfillment]
    STAFF --> P4
    P5[5.0 Reports & Alerts] --> ADMIN
    P5 --> STAFF

    D1[(D1: Users, Items, Units, Customers)]
    D2[(D2: Batches, Stock Balances, Movements)]
    D3[(D3: Sales, Payments, Shipments, Returns)]

    P1 <--> D1
    P2 --> D2
    P2 --> D1
    P3 <--> D1
    P3 <--> D2
    P3 --> D3
    P4 <--> D1
    P4 <--> D2
    P4 <--> D3
    D1 --> P5
    D2 --> P5
    D3 --> P5
```

### E.3 Sequence Diagram: POS Checkout with FEFO (Atomic)
```mermaid
sequenceDiagram
    actor C as Cashier (Android POS)
    participant API as Express POS Controller
    participant SVC as POS & FEFO Service
    participant DB as MySQL 8 (Transaction)

    C->>API: GET /api/v1/items/barcode/{code}
    API->>DB: Query item_units + item + stock availability
    DB-->>C: Return item_unit, price, available_qty

    C->>API: POST /api/v1/sales/pos/checkout (items, promo, payment, idempotency_key)
    API->>SVC: Validate payload & role
    SVC->>DB: BEGIN TRANSACTION
    SVC->>DB: Check idempotency_key (return existing if found)
    SVC->>DB: SELECT stock_balances FOR UPDATE (unexpired batches, ORDER BY expiry_date ASC)
    alt Insufficient available stock (qty - reserved_qty < needed)
        SVC->>DB: ROLLBACK
        SVC-->>C: 409 Conflict (Insufficient stock)
    else Sufficient stock
        SVC->>DB: INSERT sales (completed), sale_items, sale_item_batches
        SVC->>DB: INSERT stock_movements (-qty_base per batch)
        Note over DB: trg_stock_movement updates stock_balances.qty
        SVC->>DB: INSERT payments (verified)
        SVC->>DB: COMMIT
        SVC-->>C: 201 Created (sale_no, receipt data)
    end
```

### E.4 Online Order Lifecycle & Stock Reservation Flow
1. **Order Placed (`POST /api/v1/orders`):** Backend validates cart, blocks `narcotic_psychotropic`, checks `prescription_image_url` for `prescription` items, allocates FEFO batches (`SELECT ... FOR UPDATE`), **increments `stock_balances.reserved_qty`**, creates `sales` (`status='pending_payment'`, `prescription_status`), `sale_items`, `sale_item_batches`, and clears `cart_items`.
2. **Payment & Prescription Verification:** Customer uploads payment proof (`POST /orders/:id/payment-proof`). Staff (`admin`/`pharmacist`) verifies payment (`paid`) and prescription (`approved`).
3. **Shipment (`POST /orders/:id/shipment`):** Staff marks order `shipped`. Inside a transaction, backend **decrements `stock_balances.reserved_qty`** and **inserts `stock_movements` (`-qty_base`)**, which decrements `stock_balances.qty` via trigger.
4. **Delivery (`PATCH /orders/:id/shipment`):** Status becomes `delivered` / `completed`.
5. **Cancellation / Failed Delivery (`POST /orders/:id/cancel`):** If cancelled before shipment, backend **decrements `stock_balances.reserved_qty`** (releasing stock back to available pool) and marks `sales.status = 'cancelled'`. If failed after shipment, staff logs a `sales_return` (resellable items re-enter stock).

---

## F. Role-Based Access Control (RBAC)

### F.1 Role Design Decision
We keep the 4 staff roles (`admin`, `pharmacist`, `warehouse`, `cashier`) from `pharmacy_schema.sql` and add `customer` to `users.role`. Keeping `pharmacist` and `warehouse` distinct in the database is important because only `pharmacist` (or `admin`) may approve prescription/narcotic sales and prescription verifications, while `warehouse` focuses on receipts, transfers, opname, and shipments. For a 4-person demo, one staff test account can still be demonstrated per role.

### F.2 Permission Matrix

| Capability / Resource | `admin` | `pharmacist` | `warehouse` | `cashier` | `customer` |
|---|---|---|---|---|---|
| User & Staff Account CRUD | Full | — | — | — | — |
| System Settings (`tax_rate`, alerts) | Full | Read | — | Read | — |
| Categories, Brands, Units, Warehouses | Full | Read | Read | Read | Public Read |
| Medicine Master & Packaging/Barcodes | Full | Create/Edit | Read | Read | Public Catalog |
| View Internal Stock, Batches, Movements | Full | Full | Full | Read (Avail only) | **Never** |
| Stock Receipts, Transfers, Opname | Full | Read/Opname | Full | — | — |
| Stock Adjustments | Full | Full | Create (Count) | — | — |
| POS Checkout & QR Scan | Full | Full | — | Full | — |
| Approve Prescription / Restricted Meds | Full | Full | — | — | — |
| Promotions & Customer Groups | Full | Read | — | Apply Valid | Apply Valid |
| Customers Master & Receivables | Full | Read | — | Create/Read/Pay | Own Profile Only |
| Sales Returns | Full | Full | — | Create | — |
| Online Orders Queue & Shipments | Full | Verify Rx/Pay | Pack/Ship | Read | Own Orders Only |
| Financial & Inventory Reports | Full | Inventory/Expiry | Inventory | Own POS History | — |

### F.3 Backend Enforcement Strategy
1. `authenticate` middleware verifies JWT, loads `userId, role, customerId`, and rejects if `is_active = false` (`403 Forbidden`).
2. `authorize(...allowedRoles)` middleware checks `req.user.role` on every route.
3. **Row-level isolation:** Customer routes (`/orders/my`, `/cart`, `/account/addresses`) filter strictly by `WHERE customer_id = req.user.customerId`.

---

## G. Frontend Design & UI/UX Architecture

### G.1 Visual System & Dual Experience
- **Staff Portal (`/dashboard`, `/pos`, `/inventory`, `/sales`, `/reports`):** Clean medical-slate palette (white cards, `#0F766E` teal primary, semantic badges: Green `OK`, Amber `LOW`/`EXPIRING`, Red `EXPIRED`/`OUT`). Shared `StaffLayout` with role-filtered sidebar.
- **Customer Storefront (`/`, `/catalog`, `/cart`, `/checkout`, `/account`):** E-commerce pharmacy layout with search bar, category pills, product cards showing packaging selector & promo badge, and clear "Prescription Required" / "In-Store Only" badges.

### G.2 Page Inventory
- **Public Storefront:** Home (`/`), Catalog (`/catalog`), Product Detail (`/products/[id]`), Promotions (`/promotions`), Cart (`/cart`), Checkout (`/checkout`), Order Confirmation (`/orders/[id]/success`), Login (`/login`), Register (`/register`).
- **Customer Account:** Profile (`/account`), Addresses (`/account/addresses`), My Orders (`/account/orders`), Order Tracking (`/account/orders/[id]`).
- **Admin & Staff:** Overview Dashboard (`/dashboard`), POS (`/pos`), Medicines (`/inventory/items`), Categories/Brands/Units (`/inventory/masters`), Warehouses (`/inventory/warehouses`), Stock & Alerts (`/inventory/stock`), Batches (`/inventory/batches`), Receipts (`/inventory/receipts`), Transfers (`/inventory/transfers`), Opname (`/inventory/opnames`), Adjustments (`/inventory/adjustments`), Movements (`/inventory/movements`), Sales & Orders (`/sales/orders`), Receivables (`/sales/receivables`), Returns (`/sales/returns`), Promotions (`/sales/promotions`), Customers (`/sales/customers`), Reports (`/reports`), Users (`/admin/users`).

### G.3 Mobile-First POS & Android QR Scanner UX
- **Recommended Library:** `html5-qrcode` (open-source, works across Android Chrome/Edge/Firefox without requiring the experimental native `BarcodeDetector` API).
- **QR Payload Standard:** Encode the `item_units.barcode` string directly (e.g., `899000000001` or `PHM-{itemCode}-{unitCode}`).
- **Scanner UX Rules:**
  - Dedicated **"Scan QR / Barcode"** button opens a camera viewfinder modal (`facingMode: "environment"`).
  - **Duplicate-scan cooldown:** Ignore identical consecutive scans within `1500ms` (with a beep/toast feedback) so holding the camera over a box doesn't add 10 units accidentally.
  - **Manual Fallback:** Always render an auto-focused barcode/SKU text input right above the cart for USB scanners or camera-permission denial.
  - **HTTPS Requirement:** Document in README that Android Chrome requires HTTPS (or `localhost`) for camera access; provide `ngrok` / `next dev --experimental-https` instructions for LAN testing.

---

## H. Backend REST API Contract

**Base URL:** `/api/v1` · **Content-Type:** `application/json` · **Auth Header:** `Authorization: Bearer <token>`

### H.1 Standard Response & Error Format
- Success: `{ "success": true, "data": ... , "meta": { "page": 1, "limit": 20, "total": 100 } }`
- Error: `{ "success": false, "error": { "code": "INSUFFICIENT_STOCK", "message": "Human-readable message", "details": [] } }`

### H.2 Endpoint Reference

| Group | Method & Path | Purpose | Allowed Roles | Key Validation / Rules |
|---|---|---|---|---|
| **Auth** | `POST /auth/login` | Login staff or customer | Public | `username/email`, `password` |
| | `POST /auth/register` | Customer self-registration | Public | Creates `users(role='customer')` + `customers` |
| | `GET /auth/me` | Current user profile | Authenticated | Returns user + `customer` if applicable |
| **Users** | `GET/POST/PUT /users` | Manage staff & user active status | `admin` | Unique `username`/`email` |
| **Masters** | `GET/POST/PUT /categories`, `/brands`, `/units`, `/warehouses` | Lookup & warehouse CRUD | `admin` (write), Staff (read), Public (cat/brand) | Unique names/codes |
| **Items** | `GET /items` | List medicines + packaging | Public/Staff | Filter `search`, `category_id`, `drug_class` |
| | `GET /items/:id` | Medicine detail + units + stock | Public/Staff | Hide internal cost/batches from `customer` |
| | `POST/PUT /items` | Create/update medicine & `item_units` | `admin`, `pharmacist` | `max_stock >= min_stock`; unique barcode |
| | `GET /items/barcode/:code` | Barcode/QR lookup for POS | `admin`, `pharmacist`, `cashier` | Returns `item`, `item_unit`, `available_qty` |
| **Inventory** | `GET /stock` | Stock summary (`v_stock` / per-WH) | `admin`, `pharmacist`, `warehouse` | Filter `warehouse_id`, `status=LOW|OVER` |
| | `GET /stock/batches` | Batch list with expiry & qty | `admin`, `pharmacist`, `warehouse` | Filter `item_id`, `expiring_days` |
| | `GET /stock/expiring` | Expiring/expired batches | `admin`, `pharmacist`, `warehouse`, `cashier` | Default `<= 90` days |
| | `GET /stock/movements` | Stock movement ledger | `admin`, `pharmacist`, `warehouse` | Filter `warehouse_id`, `type`, date range |
| **Stock Docs** | `POST /stock/receipts` | Record goods received | `admin`, `warehouse`, `pharmacist` | Creates/reuses batch, `+qty` movement; `idempotency_key` |
| | `POST /stock/transfers` | Transfer between warehouses | `admin`, `warehouse` | `from <> to`; atomic `-qty` & `+qty` |
| | `POST /stock/opnames` | Create physical count draft | `admin`, `warehouse`, `pharmacist` | Snapshots `system_qty` |
| | `POST /stock/opnames/:id/post` | Post opname & create adjustment | `admin`, `pharmacist`, `warehouse` | Only `draft` → `posted`; writes `stock_adjustments` |
| | `POST /stock/adjustments` | Manual stock correction | `admin`, `pharmacist` | Mandatory `reason`, `qty_change <> 0` |
| **Customers** | `GET/POST/PUT /customers` | Customer master & groups | `admin`, `cashier` | `GET /customer-groups` |
| | `GET/POST/DELETE /account/addresses` | Customer saved addresses | `customer` | Scoped to `req.user.customerId` |
| **Promos** | `GET/POST/PUT /promotions` | Manage vouchers/promos | `admin` (write), All (read active) | `ends_at > starts_at` |
| | `POST /promotions/validate` | Preview discount for cart | `cashier`, `customer`, `admin` | Checks dates, `min_purchase`, `usage_limit` |
| **POS & Sales** | `POST /sales/pos/checkout` | Atomic POS sale + FEFO + payment | `cashier`, `admin`, `pharmacist` | `idempotency_key`; prescription check if needed |
| | `GET /sales` | Sales history | Staff (all), `cashier` (filterable), `customer` (own) | Filter `channel`, `status`, date, `customer_id` |
| | `GET /sales/:id` & `/:id/receipt` | Sale detail & receipt payload | Staff, `customer` (own only) | Returns items, batches (staff), payments |
| | `POST /sales/:id/payments` | Record installment / payment | `admin`, `cashier` | Updates receivable balance |
| | `GET /receivables` | Unpaid credit sales (`v_receivables`) | `admin`, `cashier` | Filter `overdue=true` |
| | `POST /sales/:id/returns` | Process sales return | `admin`, `cashier`, `pharmacist` | `qty <= sold - prev_returned` |
| **Online** | `GET/POST/PUT/DELETE /cart` | Customer shopping cart | `customer` | Validates available stock |
| | `POST /orders` | Place online order + reserve FEFO | `customer` | Blocks `narcotic_psychotropic`; increments `reserved_qty` |
| | `POST /orders/:id/payment-proof` | Upload payment proof | `customer` | Sets payment `status='pending'` |
| | `PATCH /orders/:id/verify` | Verify payment & prescription | `admin`, `pharmacist` | `paid` / `approved` |
| | `POST /orders/:id/shipment` | Create shipment & deduct stock | `admin`, `warehouse` | Releases `reserved_qty` & inserts `-qty` movement |
| | `PATCH /orders/:id/shipment` | Update delivery status (`delivered`/`failed`) | `admin`, `warehouse` | Sets `delivered_at` |
| | `POST /orders/:id/cancel` | Cancel unshipped order | `customer` (own), `admin` | Releases `reserved_qty` |
| **Reports** | `GET /reports/dashboard` | KPIs (sales, low stock, expiring) | `admin`, `pharmacist` | Live SQL aggregations |
| | `GET /reports/sales` | Daily/monthly/by-item/by-customer | `admin` | Date range required |

### H.3 Representative JSON: `POST /api/v1/sales/pos/checkout`
**Request:**
```json
{
  "warehouse_id": 1,
  "customer_id": 1,
  "promotion_code": "HEMAT10",
  "prescription_no": null,
  "doctor_name": null,
  "idempotency_key": "pos-20261231-9f8a7b",
  "items": [
    { "item_unit_id": 2, "qty": 2 }
  ],
  "payment": {
    "method": "cash",
    "amount": 9990,
    "tendered": 10000
  }
}
```
**Response (`201 Created`):**
```json
{
  "success": true,
  "data": {
    "sale_id": 42,
    "sale_no": "POS-20261231-0042",
    "subtotal": 9000.00,
    "discount_total": 0.00,
    "tax_rate": 11.00,
    "tax_amount": 990.00,
    "grand_total": 9990.00,
    "change": 10.00,
    "allocated_batches": [
      { "item_unit_id": 2, "batch_no": "PCT-2601", "expiry_date": "2028-06-30", "qty_base": 20 }
    ]
  }
}
```

---

## I. Business Rules & Workflows

1. **FEFO Allocation:** Query `stock_balances sb JOIN item_batches ib` where `sb.warehouse_id = ? AND ib.item_id = ? AND (ib.expiry_date IS NULL OR ib.expiry_date > CURDATE()) AND (sb.qty - sb.reserved_qty) > 0 ORDER BY (ib.expiry_date IS NULL) ASC, ib.expiry_date ASC FOR UPDATE`. Allocate across batches until `qty_needed_base` is met; rollback with `409 INSUFFICIENT_STOCK` if short.
2. **Stock Mutation Rule:** Application code **never** executes `UPDATE stock_balances SET qty = ...`. It only inserts into `stock_movements`; `trg_stock_movement` updates `qty`. Application code *only* updates `reserved_qty` for online order reservation/release.
3. **Pricing & Tax:** `unit_price = item_group_prices.price ?? item_units.sell_price`. `subtotal = SUM(qty * unit_price)`. `discount_total` is capped at `subtotal`. `tax_amount = ROUND((subtotal - discount_total) * tax_rate / 100, 2)`. `grand_total = subtotal - discount_total + tax_amount`.
4. **Drug Class Restrictions:**
   - `free`, `limited_free`, `non_drug`: Allowed on POS and Online.
   - `prescription`: POS requires `prescription_no` + `doctor_name` (staff role `pharmacist` or `admin` recommended); Online requires `prescription_image_url` and pharmacist `approved` before shipment.
   - `narcotic_psychotropic`: **POS only** with `prescription_no`, `doctor_name`, and `pharmacist`/`admin` authorization. **Blocked on Online Storefront.**
5. **Credit Sales:** Allowed only when `customer_id IS NOT NULL`, `due_date IS NOT NULL`, and `(current_receivable_balance + new_unpaid_amount) <= customers.credit_limit`.
6. **Sales Returns:** `return_qty_base <= sold_qty_base - previously_returned_qty_base`. Only `item_condition = 'resellable'` writes a `+qty` `stock_movements` row (`movement_type = 'sale_return'`). `refund_method = 'reduce_debt'` reduces `v_receivables.balance`.

---

## J. Testing Plan & Acceptance Criteria

### J.1 Key Integration Test Scenarios (Must Pass Before Submission)
1. **POS Sale & Stock Deduction:** Sell 2 strips (`qty_in_base=10`) → `stock_balances.qty` decreases by `20` and `stock_movements` has `-20`.
2. **QR Scan Lookup:** `GET /items/barcode/899000000001` returns Paracetamol Strip (`qty_in_base=10`, `sell_price=4500`) without altering stock.
3. **Expired Batch Block:** Batch with `expiry_date <= CURDATE()` is skipped by FEFO; if no unexpired batch exists, checkout returns `409`.
4. **FEFO Ordering:** Two batches (`2027-01-15` qty 5, `2028-06-30` qty 20); selling 8 takes 5 from `2027-01-15` and 3 from `2028-06-30`.
5. **Concurrency Lock:** Two parallel checkout requests for the last 5 units → exactly 1 succeeds (`201`), 1 fails (`409`); `qty` stays `>= 0`.
6. **Idempotency:** Repeating `POST /sales/pos/checkout` with the same `idempotency_key` returns the original sale without double-deducting stock.
7. **Atomic Transfer:** Transferring 100 units from `MAIN` to `WH2` writes `-100` and `+100` movements; insufficient source stock rolls back both.
8. **Customer Isolation:** Customer A requesting `GET /orders/{customerB_order_id}` receives `403` or `404`.
9. **Price Tamper Protection:** Client sending `unit_price: 1` in checkout payload is ignored; backend uses DB price.
10. **Online Order Reservation & Cancel:** Placing an order increments `reserved_qty`; cancelling decrements `reserved_qty` back to 0.
11. **Promo Validity:** Expired voucher or order below `min_purchase` is rejected (`400`).
12. **Damaged Return:** Returning 5 units with `item_condition = 'damaged'` creates `sales_return` without increasing `stock_balances.qty`.
13. **Credit Receivable:** Sale with `grand_total = 100000` and `payment = 40000` appears in `v_receivables` with `balance = 60000`.

---

## K. Team Work Breakdown (4–5 Members)

Before parallel coding starts (Hour 0–2), **all members must freeze**: (1) `002_audit_improvements.sql`, (2) `.env` & JWT payload shape, and (3) Section H API response envelope.

### 5-Member Allocation
| Member | Area | DB & Backend Ownership | Frontend Ownership | Testing & Docs |
|---|---|---|---|---|
| **M1** | **Lead Architect, Auth & Integration** | Migration scripts, `config/db.ts`, `auth`, `users`, `app_settings`, RBAC middleware | `StaffLayout`, Login/Register, User Management, Settings | Integration test harness, Docker/DB setup, Report 4b/4e |
| **M2** | **Inventory Core (Module A)** | `categories`, `brands`, `units`, `warehouses`, `items`, `item_units`, `batches`, `stock_receipts` | Medicine Master, Packaging/QR Generator, Stock Receipts, Alerts | Unit tests for receipts & barcode lookup |
| **M3** | **Inventory Control & Reports** | `stock_transfers`, `stock_opnames`, `stock_adjustments`, `stock_movements`, `reports` | Transfers, Opname Sheet, Adjustments, Movements, Admin Dashboard | Concurrency & transfer atomicity tests |
| **M4** | **POS & Sales Core (Module C)** | `posService` (FEFO), `customers`, `payments`, `receivables`, `sales_returns` | Mobile-first POS + `html5-qrcode` Scanner, Receipt Print, Receivables, Returns | FEFO, credit limit & return tests |
| **M5** | **Customer Storefront & QA** | `cart_items`, `promotions`, `orders`, `shipments` | Public Storefront, Cart, Checkout, Order Tracking, Staff Order Queue | End-to-end test execution, Report 4a/4d/4f |

*If 4 Members:* Merge **M1 + M3's Reports/Dashboard** (M1 owns Auth, Setup, and Reports; M2 owns all Module A Inventory; M3 owns POS, Customers, Receivables, Returns; M4 owns Storefront, Promos, Online Orders, Shipments, and QA coordination).

---

## L. Development Roadmap (Realistic for 2 Jan 2027 Deadline)

Given the current date (**30 Dec 2026**) and submission deadline (**2 Jan 2027**), features are strictly prioritized:

### Phase 1 — P0: Essential MVP (30 Dec Night – 31 Dec Evening)
*Smallest complete, demonstrable product satisfying Module A + C core:*
- **DB:** Run `pharmacy_schema.sql` + `002_audit_improvements.sql` + seed data.
- **Auth:** Login + RBAC middleware + Customer registration.
- **Module A Core:** Medicine Master + `item_units` (barcodes) + Stock Receipts (batch/expiry) + Stock Overview & Low-Stock/Expiry Alerts.
- **Module C Core:** Mobile-friendly POS + Android `html5-qrcode` scanner + Manual fallback + FEFO deduction + Cash/QRIS/Transfer payment + Printable Receipt + Sales History.

### Phase 2 — P1: Important Integration (1 Jan Morning – 1 Jan Evening)
- **Module A:** Stock Transfers, Stock Opname (draft → post), Stock Adjustments, Movement History.
- **Module C:** Customer Storefront (Catalog, Cart, Checkout with `reserved_qty`, Order Tracking), Staff Order Verification & Shipment (`reserved_qty` → `stock_movements`), Promotions/Vouchers, Sales Returns.
- **Reports:** Admin Dashboard KPIs + Sales & Stock Reports.

### Phase 3 — P2: Additional & Submission Polish (2 Jan Morning – Deadline)
- **P2 (If time permits):** Credit sales installments (`v_receivables` UI), Customer Group Pricing UI, Prescription image upload preview.
- **Mandatory Submission Tasks:** Execute Section J integration tests, export DBeaver ERD screenshot, finalize **Report (4a–4f)**, zip source code + SQL + report, and upload to Edlink before deadline.

---

## M. Risks and Technical Decisions

| Risk | Severity | Mitigation |
|---|---|---|
| **Android Camera Blocked on HTTP** | High | Android Chrome blocks `getUserMedia` on non-HTTPS LAN IPs. Use `ngrok` / `cloudflared` HTTPS tunnel during testing & live demo, plus keep manual barcode input always visible. |
| **3-Day Timeline Overrun** | High | Enforce strict P0-first gate: do not start P1 online storefront UI until P0 POS + FEFO + Stock Receipt work end-to-end. |
| **Concurrent Stock / Deadlocks** | Medium | Always lock `stock_balances` rows with `ORDER BY warehouse_id, batch_id FOR UPDATE` inside `withTransaction`. |
| **Polymorphic `ref_id` Integrity** | Medium | Enforce `idempotency_key` on source documents and only create `stock_movements` inside dedicated service methods. |
| **Unverified Tax / Regulatory Rules** | Low (Academic) | Store `tax_rate` in `app_settings` (default `11.00%`); block `narcotic_psychotropic` online and require `prescription_no` for `prescription` items. Document as academic assumptions. |

### Decisions Requiring Immediate Team Agreement (Day 1 Kickoff)
1. Confirm 4-member vs. 5-member role split (Section K).
2. Agree on JWT transport (`Authorization: Bearer` header in `localStorage`/memory vs. `httpOnly` cookie — `Bearer` header is simpler for separate Next.js `:3000` and Express `:4000` ports).
3. Freeze `002_audit_improvements.sql` before any controller/service coding begins.
