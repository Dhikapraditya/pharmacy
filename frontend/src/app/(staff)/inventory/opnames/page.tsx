'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Warehouse } from '@/types/api';

interface OpnameRow {
  id: number;
  opname_no: string;
  warehouse_name?: string;
  opname_date: string;
  status: string;
  notes?: string | null;
}

interface BatchOption {
  batch_id: number;
  item_name: string;
  batch_no: string;
  qty: number;
}

export default function OpnamesPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <OpnamesView />
    </ProtectedRoute>
  );
}

function OpnamesView() {
  const [opnames, setOpnames] = useState<OpnameRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [warehouseId, setWarehouseId] = useState<number>(1);
  const [batchId, setBatchId] = useState<number>(0);
  const [physicalQty, setPhysicalQty] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [opRes, whRes, bRes] = await Promise.all([
        api.get<OpnameRow[]>('/stock/opnames'),
        api.get<Warehouse[]>('/warehouses', { silentError: true }),
        api.get<BatchOption[]>('/stock/batches', { silentError: true }),
      ]);
      setOpnames(Array.isArray(opRes.data) ? opRes.data : []);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/stock/opnames', {
        warehouse_id: warehouseId,
        notes: notes.trim() || null,
        items: [{ batch_id: batchId, physical_qty: physicalQty }],
      });
      toast.success('Opname draft created');
      setNotes('');
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePost = async (id: number) => {
    await api.post(`/stock/opnames/${id}/post`);
    toast.success('Opname posted & adjustment generated');
    loadData();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Stock Opname</h1>
        <p className="text-xs text-slate-500">
          Physical stock count sheet (`difference = physical - system`) and one-click posting
        </p>
      </div>

      <form
        onSubmit={handleCreate}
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
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-600">Batch</label>
          <select
            value={batchId}
            onChange={(e) => setBatchId(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {batches.map((b, i) => (
              <option key={`${b.batch_id}-${i}`} value={b.batch_id}>
                {b.item_name} — {b.batch_no} (System: {b.qty})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Physical Qty</label>
          <input
            type="number"
            min={0}
            value={physicalQty}
            onChange={(e) => setPhysicalQty(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={submitting || !batchId}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Save Draft
        </button>
      </form>

      <DataTable
        loading={loading}
        data={opnames}
        rowKey={(r) => r.id}
        emptyMessage="No stock opname records."
        columns={[
          { key: 'no', header: 'Opname No', render: (r) => <span className="font-mono font-semibold">{r.opname_no}</span> },
          { key: 'wh', header: 'Warehouse', render: (r) => r.warehouse_name ?? '—' },
          { key: 'date', header: 'Date', render: (r) => formatDate(r.opname_date) },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                {r.status}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (r) =>
              r.status === 'draft' ? (
                <button
                  type="button"
                  onClick={() => handlePost(r.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Post Opname
                </button>
              ) : (
                <span className="text-xs text-slate-400">Posted</span>
              ),
          },
        ]}
      />
    </div>
  );
}
