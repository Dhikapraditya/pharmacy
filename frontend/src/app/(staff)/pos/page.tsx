'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { BarcodeScannerModal } from '@/components/BarcodeScannerModal';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ReceiptPrintView } from '@/components/ReceiptPrintView';
import { api } from '@/lib/api';
import {
  cn,
  drugClassBadgeColor,
  drugClassLabel,
  formatIDR,
  generateIdempotencyKey,
} from '@/lib/format';
import type {
  BarcodeLookupResult,
  Customer,
  DrugClass,
  PaymentMethod,
  PromotionValidationResult,
  ReceiptData,
  Warehouse,
} from '@/types/api';

interface CartLine {
  item_unit_id: number;
  item_id: number;
  item_name: string;
  item_code: string;
  unit_name: string;
  barcode: string;
  qty_in_base: number;
  unit_price: number;
  available_qty: number;
  drug_class: DrugClass;
  qty: number;
}

interface PosCheckoutResponse extends ReceiptData {
  sale_id: number;
  sale_no: string;
}

export default function PosPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'cashier']}>
      <PosWorkspace />
    </ProtectedRoute>
  );
}

function PosWorkspace() {
  const manualInputRef = useRef<HTMLInputElement>(null);

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [taxRate, setTaxRate] = useState<number>(11);

  const [warehouseId, setWarehouseId] = useState<number>(1);
  const [customerId, setCustomerId] = useState<string>('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [promoResult, setPromoResult] = useState<PromotionValidationResult | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);

  const [prescriptionNo, setPrescriptionNo] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [tenderedInput, setTenderedInput] = useState<string>('');
  const [isCredit, setIsCredit] = useState(false);
  const [partialAmountInput, setPartialAmountInput] = useState<string>('');

  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey('pos')
  );
  const [checkingOut, setCheckingOut] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    manualInputRef.current?.focus();

    const loadInit = async () => {
      try {
        const [whRes, custRes, setRes] = await Promise.all([
          api.get<Warehouse[]>('/warehouses', { silentError: true }),
          api.get<Customer[]>('/customers', { query: { limit: 100 }, silentError: true }),
          api.get<{ settings: Record<string, string> }>('/settings', { silentError: true }),
        ]);
        setWarehouses(whRes.data);
        if (whRes.data.length > 0) {
          setWarehouseId(whRes.data[0].id);
        }
        setCustomers(custRes.data);
        const rawTax = Number(setRes.data?.settings?.tax_rate);
        if (Number.isFinite(rawTax)) {
          setTaxRate(rawTax);
        }
      } catch {
        // Silent partial failure allowed
      }
    };
    loadInit();
  }, []);

  const addScannedResultToCart = useCallback((result: BarcodeLookupResult) => {
    setIdempotencyKey(generateIdempotencyKey('pos'));
    setPromoResult(null);

    setCart((prev) => {
      const existing = prev.find((l) => l.item_unit_id === result.item_unit.id);
      if (existing) {
        return prev.map((l) =>
          l.item_unit_id === result.item_unit.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [
        ...prev,
        {
          item_unit_id: result.item_unit.id,
          item_id: result.item.id,
          item_name: result.item.name,
          item_code: result.item.code,
          unit_name: result.item_unit.unit_name,
          barcode: result.item_unit.barcode,
          qty_in_base: result.item_unit.qty_in_base,
          unit_price: Number(result.item_unit.sell_price),
          available_qty: Number(result.available_qty ?? 0),
          drug_class: result.item.drug_class,
          qty: 1,
        },
      ];
    });
  }, []);

  const handleManualLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;

    setLookingUp(true);
    try {
      const res = await api.get<BarcodeLookupResult>(
        `/items/barcode/${encodeURIComponent(code)}`,
        { query: { warehouse_id: warehouseId } }
      );
      addScannedResultToCart(res.data);
      toast.success(`Added ${res.data.item.name} (${res.data.item_unit.unit_name})`);
      setBarcodeInput('');
    } catch {
      // toast handled by api client
    } finally {
      setLookingUp(false);
      manualInputRef.current?.focus();
    }
  };

  const updateLineQty = (itemUnitId: number, nextQty: number) => {
    setIdempotencyKey(generateIdempotencyKey('pos'));
    setPromoResult(null);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((l) => l.item_unit_id !== itemUnitId));
      return;
    }
    setCart((prev) =>
      prev.map((l) => (l.item_unit_id === itemUnitId ? { ...l, qty: nextQty } : l))
    );
  };

  const removeLine = (itemUnitId: number) => {
    setIdempotencyKey(generateIdempotencyKey('pos'));
    setPromoResult(null);
    setCart((prev) => prev.filter((l) => l.item_unit_id !== itemUnitId));
  };

  // Preview estimate only — backend totals are authoritative on checkout
  const previewTotals = useMemo(() => {
    const subtotal = cart.reduce((sum, line) => sum + line.unit_price * line.qty, 0);
    const discount = promoResult ? Number(promoResult.discount_amount) : 0;
    const cappedDiscount = Math.min(subtotal, Math.max(0, discount));
    const tax = Math.round(((subtotal - cappedDiscount) * taxRate) / 100);
    const grandTotal = subtotal - cappedDiscount + tax;
    return { subtotal, discount: cappedDiscount, tax, grandTotal };
  }, [cart, promoResult, taxRate]);

  const requiresPrescription = useMemo(
    () =>
      cart.some(
        (l) =>
          l.drug_class === 'prescription' || l.drug_class === 'narcotic_psychotropic'
      ),
    [cart]
  );

  const handleValidatePromo = async () => {
    const code = promoCode.trim();
    if (!code || cart.length === 0) {
      toast.error('Add items to cart and enter a voucher code first');
      return;
    }
    setValidatingPromo(true);
    try {
      const res = await api.post<PromotionValidationResult>('/promotions/validate', {
        code,
        items: cart.map((l) => ({ item_unit_id: l.item_unit_id, qty: l.qty })),
        customer_id: customerId ? Number(customerId) : null,
      });
      setPromoResult(res.data);
      toast.success(
        `Promo ${res.data.promotion.code} applied (-${formatIDR(res.data.discount_amount)})`
      );
    } catch {
      setPromoResult(null);
    } finally {
      setValidatingPromo(false);
    }
  };

  const tenderedNum = tenderedInput === '' ? previewTotals.grandTotal : Number(tenderedInput);
  const estimatedChange =
    paymentMethod === 'cash' && !isCredit
      ? Math.max(0, (Number.isFinite(tenderedNum) ? tenderedNum : 0) - previewTotals.grandTotal)
      : 0;

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }
    if (requiresPrescription && (!prescriptionNo.trim() || !doctorName.trim())) {
      toast.error('Prescription number and doctor name are required for Rx/narcotic items');
      return;
    }
    if (isCredit && (!customerId || !dueDate)) {
      toast.error('Select a customer and due date for credit sales');
      return;
    }

    const payAmount = isCredit
      ? Number(partialAmountInput || 0)
      : previewTotals.grandTotal;

    if (paymentMethod === 'cash' && !isCredit && tenderedNum < payAmount) {
      toast.error('Cash tendered is less than total amount');
      return;
    }

    setCheckingOut(true);
    try {
      const res = await api.post<PosCheckoutResponse>('/sales/pos/checkout', {
        warehouse_id: warehouseId,
        customer_id: customerId ? Number(customerId) : null,
        promotion_code: promoResult?.promotion.code ?? null,
        prescription_no: prescriptionNo.trim() || null,
        doctor_name: doctorName.trim() || null,
        due_date: isCredit ? dueDate : null,
        notes: notes.trim() || null,
        idempotency_key: idempotencyKey,
        items: cart.map((l) => ({ item_unit_id: l.item_unit_id, qty: l.qty })),
        payment: {
          method: paymentMethod,
          amount: payAmount,
          tendered: paymentMethod === 'cash' && !isCredit ? tenderedNum : undefined,
        },
      });

      toast.success(`Sale ${res.data.sale_no} completed`);

      // Fetch full receipt from backend so receipt always displays authoritative DB records
      let receiptPayload: ReceiptData = res.data;
      if (res.data.sale_id) {
        try {
          const recRes = await api.get<ReceiptData>(
            `/sales/${res.data.sale_id}/receipt`,
            { silentError: true }
          );
          receiptPayload = {
            ...recRes.data,
            change: res.data.change ?? estimatedChange,
            allocated_batches: res.data.allocated_batches ?? recRes.data.allocated_batches,
          };
        } catch {
          // fallback to checkout response
        }
      }

      setCompletedReceipt(receiptPayload);

      // Reset POS state for next transaction
      setCart([]);
      setPromoCode('');
      setPromoResult(null);
      setPrescriptionNo('');
      setDoctorName('');
      setDueDate('');
      setNotes('');
      setTenderedInput('');
      setPartialAmountInput('');
      setIsCredit(false);
      setIdempotencyKey(generateIdempotencyKey('pos'));
    } catch {
      // Keep cart and idempotencyKey intact for safe retry
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Point of Sale (POS)</h1>
          <p className="text-xs text-slate-500">
            Mobile-first Android QR scanning · FEFO batch deduction · Backend-verified totals
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(Number(e.target.value))}
            aria-label="Select warehouse"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-600 focus:outline-none"
          >
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-800 active:scale-[0.99] transition"
          >
            <Camera className="h-4 w-4" />
            <span>Scan QR</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Grid: Stacks cleanly at 360px, 12-col split on desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Barcode Input + Cart */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8 min-w-0">
          {/* Auto-focused manual barcode/SKU fallback above cart */}
          <form
            onSubmit={handleManualLookup}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                ref={manualInputRef}
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Scan or type barcode / SKU (e.g. 899000000001)…"
                autoComplete="off"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={lookingUp || !barcodeInput.trim()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {lookingUp ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add
              </button>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="sm:hidden inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <QrCode className="h-4 w-4" />
                Scan
              </button>
            </div>
          </form>

          {/* Cart Items */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-brand-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  Cart ({cart.reduce((s, l) => s + l.qty, 0)} items)
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setPromoResult(null);
                  }}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Clear Cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="px-4 py-12 text-center text-slate-400">
                <QrCode className="mx-auto mb-2 h-10 w-10 opacity-40" />
                <p className="text-sm font-medium text-slate-600">Cart is empty</p>
                <p className="text-xs mt-1">
                  Tap &ldquo;Scan QR&rdquo; or enter a barcode above to add medicine.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((line) => {
                  const neededBase = line.qty * line.qty_in_base;
                  const lowStockWarn = neededBase > line.available_qty;

                  return (
                    <li
                      key={line.item_unit_id}
                      className="p-3 sm:p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {line.item_name}
                          </p>
                          <span
                            className={cn(
                              'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                              drugClassBadgeColor(line.drug_class)
                            )}
                          >
                            {drugClassLabel(line.drug_class)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {line.unit_name} ({line.qty_in_base} base) · {formatIDR(line.unit_price)} ·
                          Avail: {line.available_qty} base
                        </p>
                        {lowStockWarn && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Exceeds available stock ({neededBase} &gt; {line.available_qty} base)
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.item_unit_id, line.qty - 1)}
                            aria-label="Decrease quantity"
                            className="p-2 text-slate-700 hover:bg-slate-100 rounded-l-lg"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={line.qty}
                            onChange={(e) =>
                              updateLineQty(line.item_unit_id, Number(e.target.value) || 0)
                            }
                            aria-label="Quantity"
                            className="w-12 bg-white py-1.5 text-center text-sm font-semibold text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.item_unit_id, line.qty + 1)}
                            aria-label="Increase quantity"
                            className="p-2 text-slate-700 hover:bg-slate-100 rounded-r-lg"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="w-24 text-right text-sm font-bold text-slate-900">
                          {formatIDR(line.unit_price * line.qty)}
                        </p>

                        <button
                          type="button"
                          onClick={() => removeLine(line.item_unit_id)}
                          aria-label="Remove item"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Customer, Promo, Rx, Payment & Summary */}
        <div className="space-y-4 lg:col-span-5 xl:col-span-4 min-w-0">
          {/* Customer & Prescription */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Customer (optional for cash)
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            {requiresPrescription && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Prescription Required
                </p>
                <input
                  type="text"
                  value={prescriptionNo}
                  onChange={(e) => setPrescriptionNo(e.target.value)}
                  placeholder="Prescription No *"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Doctor Name *"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}

            {/* Promo / Voucher */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                Voucher / Promo Code
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="e.g. HEMAT10"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm uppercase focus:border-brand-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleValidatePromo}
                  disabled={validatingPromo || !promoCode.trim()}
                  className="rounded-lg border border-brand-700 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
                >
                  {validatingPromo ? 'Checking…' : 'Apply'}
                </button>
              </div>
              {promoResult && (
                <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {promoResult.promotion.name} (-{formatIDR(promoResult.discount_amount)})
                </p>
              )}
            </div>
          </div>

          {/* Payment & Totals */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Est. Subtotal</span>
                <span>{formatIDR(previewTotals.subtotal)}</span>
              </div>
              {previewTotals.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo Discount</span>
                  <span>-{formatIDR(previewTotals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Est. Tax ({taxRate}%)</span>
                <span>{formatIDR(previewTotals.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Est. Total</span>
                <span>{formatIDR(previewTotals.grandTotal)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Final totals are recalculated authoritatively by the backend on checkout.
              </p>
            </div>

            {/* Payment Method Buttons */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                Payment Method
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'cash', label: 'Cash', icon: Wallet },
                    { id: 'qris', label: 'QRIS', icon: QrCode },
                    { id: 'transfer', label: 'Transfer', icon: CreditCard },
                    { id: 'card', label: 'Card', icon: CreditCard },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition',
                      paymentMethod === id
                        ? 'border-brand-700 bg-brand-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Credit toggle */}
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isCredit}
                onChange={(e) => setIsCredit(e.target.checked)}
                className="rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              Credit / Partial Payment Sale
            </label>

            {isCredit ? (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <input
                  type="number"
                  min={0}
                  value={partialAmountInput}
                  onChange={(e) => setPartialAmountInput(e.target.value)}
                  placeholder="Initial payment amount (Rp)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  aria-label="Due date"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                />
              </div>
            ) : (
              paymentMethod === 'cash' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Cash Tendered
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={tenderedInput}
                    onChange={(e) => setTenderedInput(e.target.value)}
                    placeholder={String(previewTotals.grandTotal)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-brand-600 focus:outline-none"
                  />
                  <div className="flex justify-between text-xs font-medium text-slate-600">
                    <span>Est. Change</span>
                    <span className="font-bold text-emerald-700">
                      {formatIDR(estimatedChange)}
                    </span>
                  </div>
                </div>
              )
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={checkingOut || cart.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 text-sm font-bold text-white shadow hover:bg-brand-800 disabled:opacity-50 transition"
            >
              {checkingOut && <Loader2 className="h-4 w-4 animate-spin" />}
              Complete Checkout
            </button>
          </div>
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        warehouseId={warehouseId}
        onItemScanned={addScannedResultToCart}
      />

      {completedReceipt && (
        <ReceiptPrintView
          receipt={completedReceipt}
          asModal
          onClose={() => {
            setCompletedReceipt(null);
            manualInputRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
