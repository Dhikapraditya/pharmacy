'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatDate, generateIdempotencyKey } from '@/lib/format';
import type { Warehouse } from '@/types/api';

interface AdjustmentRow {
  id: number;
  adjustment_no: string;
  warehouse_name?: string;
  adjustment_date: string;
  reason: string;
}

interface BatchOption {
  batch_id: number;
  item_name: string;
  batch_no: string;
  qty: number;
}

export default function AdjustmentsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <AdjustmentsView />
    </ProtectedRoute>
  );
}

function AdjustmentsView() {
  const { hasRole } = useAuth();
  const canCreate = hasRole('admin', 'pharmacist');

  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [warehouseId, setWarehouseId] = useState<number>(1);
  const [batchId, setBatchId] = useState<number>(0);
  const [qtyChange, setQtyChange] = useState<number>(-1);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [adjRes, whRes, bRes] = await Promise.all([
        api.get<AdjustmentRow[]>('/stock/adjustments'),
        api.get<Warehouse[]>('/warehouses', { silentError: true }),
        api.get<BatchOption[]>('/stock/batches', { silentError: true }),
      ]);
      setAdjustments(Array.isArray(adjRes.data) ? adjRes.data : []);
      setWarehouses(whRes.data);
      if (whRes.data.length > 0) setWarehouseId(whRes.data[0].id);
      const bList = Array.isArray(bRes.data) ? bRes.data : [];
      setBatches(bList);
      if (bList.length > 0) setBatchId(bList[0].batch_id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyChange === 0) {
      toast.error('Quantity change cannot be 0');
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Provide a reason (min 3 characters)');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/stock/adjustments', {
        warehouse_id: warehouseId,
        reason: reason.trim(),
        idempotency_key: generateIdempotencyKey('adj'),
        items: [{ batch_id: batchId, qty_change: qtyChange }],
      });
      toast.success('Stock adjustment posted');
      setReason('');
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Stock Adjustments</h1>
        <p className="text-xs text-slate-500">
          Manual stock corrections with mandatory audit reason (`qty_change != 0`)
        </p>
      </div>

      {canCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
        >
          <div>
            <label className="text-xs font-semibold text-slate-600">Warehouse</label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Batch</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {batches.map((b, i) => (
                <option key={`${b.batch_id}-${i}`} value={b.batch_id}>
                  {b.item_name} — {b.batch_no} ({b.qty})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Qty Change (+/-)</label>
            <input
              type="number"
              value={qtyChange}
              onChange={(e) => setQtyChange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Reason *</label>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Damaged packaging"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !batchId}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Post Adjustment
          </button>
        </form>
      )}

      <DataTable
        loading={loading}
        data={adjustments}
        rowKey={(r) => r.id}
        emptyMessage="No stock adjustments yet."
        columns={[
          { key: 'no', header: 'Adjustment No', render: (r) => <span className="font-mono font-semibold">{r.adjustment_no}</span> },
          { key: 'wh', header: 'Warehouse', render: (r) => r.warehouse_name ?? '—' },
          { key: 'date', header: 'Date', render: (r) => formatDate(r.adjustment_date) },
          { key: 'reason', header: 'Reason', render: (r) => r.reason },
        ]}
      />
    </div>
  );
}
