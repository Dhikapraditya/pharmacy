'use client';

import React, { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatIDR } from '@/lib/format';

interface SaleBatchLine {
  sale_item_batch_id: number;
  item_name: string;
  batch_no: string;
  qty_base: number;
  returned_qty_base?: number;
}

interface SaleDetail {
  id: number;
  sale_no: string;
  grand_total: number;
  items?: Array<{
    item_name: string;
    unit_name: string;
    qty: number;
    qty_base: number;
    batches?: SaleBatchLine[];
  }>;
}

export default function SalesReturnsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'cashier']}>
      <SalesReturnsView />
    </ProtectedRoute>
  );
}

function SalesReturnsView() {
  const [saleIdInput, setSaleIdInput] = useState('');
  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [loading, setLoading] = useState(false);

  const [selectedBatchId, setSelectedBatchId] = useState<number>(0);
  const [qtyBase, setQtyBase] = useState<number>(1);
  const [condition, setCondition] = useState<'resellable' | 'damaged' | 'expired'>('resellable');
  const [refundMethod, setRefundMethod] = useState<'cash' | 'transfer' | 'reduce_debt'>('cash');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const lookupSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleIdInput.trim()) return;
    setLoading(true);
    try {
      const res = await api.get<SaleDetail>(`/sales/${saleIdInput.trim()}`);
      setSale(res.data);
      const firstBatch = res.data.items?.flatMap((i) => i.batches ?? [])[0];
      if (firstBatch) setSelectedBatchId(firstBatch.sale_item_batch_id);
    } finally {
      setLoading(false);
    }
  };

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sale || !selectedBatchId || !reason.trim()) {
      toast.error('Select a batch and enter a return reason');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/sales/${sale.id}/returns`, {
        reason: reason.trim(),
        refund_method: refundMethod,
        items: [
          {
            sale_item_batch_id: selectedBatchId,
            qty_base: qtyBase,
            item_condition: condition,
          },
        ],
      });
      toast.success('Sales return recorded');
      setReason('');
      setSale(null);
      setSaleIdInput('');
    } finally {
      setSubmitting(false);
    }
  };

  const batchOptions = sale?.items?.flatMap((i) =>
    (i.batches ?? []).map((b) => ({
      ...b,
      label: `${i.item_name} — Batch ${b.batch_no} (Sold ${b.qty_base} base)`,
    }))
  ) ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Sales Returns</h1>
        <p className="text-xs text-slate-500">
          Process customer returns. Only <span className="font-semibold">resellable</span> items restore stock balances.
        </p>
      </div>

      <form
        onSubmit={lookupSale}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={saleIdInput}
            onChange={(e) => setSaleIdInput(e.target.value)}
            placeholder="Enter Sale ID (from Sales History)…"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {loading ? 'Loading…' : 'Load Sale'}
        </button>
      </form>

      {sale && (
        <form
          onSubmit={handleReturn}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <p className="font-mono text-sm font-bold text-slate-900">{sale.sale_no}</p>
              <p className="text-xs text-slate-500">Sale ID #{sale.id}</p>
            </div>
            <p className="font-bold text-slate-900">{formatIDR(sale.grand_total)}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Allocated Batch</label>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {batchOptions.length === 0 ? (
                  <option value={0}>No batch allocations found</option>
                ) : (
                  batchOptions.map((b) => (
                    <option key={b.sale_item_batch_id} value={b.sale_item_batch_id}>
                      {b.label}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Return Qty (base)</label>
              <input
                type="number"
                min={1}
                value={qtyBase}
                onChange={(e) => setQtyBase(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as 'resellable' | 'damaged' | 'expired')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="resellable">Resellable (restores stock)</option>
                <option value="damaged">Damaged (no stock restore)</option>
                <option value="expired">Expired (no stock restore)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Refund Method</label>
              <select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value as 'cash' | 'transfer' | 'reduce_debt')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="transfer">Transfer</option>
                <option value="reduce_debt">Reduce Receivable Debt</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Reason *</label>
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Wrong dosage selected"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedBatchId}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit Return
          </button>
        </form>
      )}
    </div>
  );
}
