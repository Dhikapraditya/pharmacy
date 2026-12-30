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

interface TransferRow {
  id: number;
  transfer_no: string;
  from_warehouse_name?: string;
  to_warehouse_name?: string;
  transfer_date: string;
  notes?: string | null;
}

interface BatchOption {
  batch_id: number;
  item_name: string;
  batch_no: string;
  warehouse_id: number;
  qty: number;
}

export default function TransfersPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'warehouse', 'pharmacist']}>
      <TransfersView />
    </ProtectedRoute>
  );
}

function TransfersView() {
  const { hasRole } = useAuth();
  const canCreate = hasRole('admin', 'warehouse');

  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [fromWh, setFromWh] = useState<number>(1);
  const [toWh, setToWh] = useState<number>(2);
  const [batchId, setBatchId] = useState<number>(0);
  const [qtyBase, setQtyBase] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [trRes, whRes, bRes] = await Promise.all([
        api.get<TransferRow[]>('/stock/transfers'),
        api.get<Warehouse[]>('/warehouses', { silentError: true }),
        api.get<BatchOption[]>('/stock/batches', { silentError: true }),
      ]);
      setTransfers(Array.isArray(trRes.data) ? trRes.data : []);
      setWarehouses(whRes.data);
      if (whRes.data.length > 0) setFromWh(whRes.data[0].id);
      if (whRes.data.length > 1) setToWh(whRes.data[1].id);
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
    if (fromWh === toWh) {
      toast.error('Source and destination warehouses must be different');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/stock/transfers', {
        from_warehouse_id: fromWh,
        to_warehouse_id: toWh,
        notes: notes.trim() || null,
        idempotency_key: generateIdempotencyKey('trf'),
        items: [{ batch_id: batchId, qty_base: qtyBase }],
      });
      toast.success('Stock transfer completed atomically');
      setNotes('');
      setQtyBase(1);
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Stock Transfers</h1>
        <p className="text-xs text-slate-500">
          Atomic inter-warehouse mutations (`-qty` source &amp; `+qty` destination)
        </p>
      </div>

      {canCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
        >
          <div>
            <label className="text-xs font-semibold text-slate-600">From Warehouse</label>
            <select
              value={fromWh}
              onChange={(e) => setFromWh(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">To Warehouse</label>
            <select
              value={toWh}
              onChange={(e) => setToWh(Number(e.target.value))}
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
                  {b.item_name} — {b.batch_no} (qty {b.qty})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Qty (base)</label>
            <input
              type="number"
              min={1}
              value={qtyBase}
              onChange={(e) => setQtyBase(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !batchId}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Transfer
          </button>
        </form>
      )}

      <DataTable
        loading={loading}
        data={transfers}
        rowKey={(r) => r.id}
        emptyMessage="No transfers yet."
        columns={[
          { key: 'no', header: 'Transfer No', render: (r) => <span className="font-mono font-semibold">{r.transfer_no}</span> },
          { key: 'from', header: 'From', render: (r) => r.from_warehouse_name ?? '—' },
          { key: 'to', header: 'To', render: (r) => r.to_warehouse_name ?? '—' },
          { key: 'date', header: 'Date', render: (r) => formatDate(r.transfer_date) },
          { key: 'notes', header: 'Notes', render: (r) => r.notes || '—' },
        ]}
      />
    </div>
  );
}
