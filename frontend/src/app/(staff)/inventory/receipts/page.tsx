'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatDate, generateIdempotencyKey } from '@/lib/format';
import type { Item, Warehouse } from '@/types/api';

interface ReceiptRow {
  id: number;
  receipt_no: string;
  warehouse_name?: string;
  supplier_name: string;
  receipt_date: string;
  notes?: string | null;
  item_count?: number;
}

interface ReceiptLineDraft {
  item_id: number;
  batch_no: string;
  expiry_date: string;
  item_unit_id: string;
  qty: number;
  buy_price: number;
}

export default function StockReceiptsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <StockReceiptsView />
    </ProtectedRoute>
  );
}

function StockReceiptsView() {
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [items, setItems] = useState<Item[]>([]);

  const [warehouseId, setWarehouseId] = useState<number>(1);
  const [supplierName, setSupplierName] = useState('');
  const [receiptDate, setReceiptDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<ReceiptLineDraft[]>([
    { item_id: 0, batch_no: '', expiry_date: '', item_unit_id: '', qty: 1, buy_price: 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, whRes, itemRes] = await Promise.all([
        api.get<ReceiptRow[]>('/stock/receipts'),
        api.get<Warehouse[]>('/warehouses', { silentError: true }),
        api.get<Item[]>('/items', { query: { limit: 100 }, silentError: true }),
      ]);
      setReceipts(Array.isArray(recRes.data) ? recRes.data : []);
      setWarehouses(whRes.data);
      if (whRes.data.length > 0) setWarehouseId(whRes.data[0].id);
      setItems(itemRes.data);
      if (itemRes.data.length > 0) {
        setLines((prev) =>
          prev.map((l, i) => (i === 0 && !l.item_id ? { ...l, item_id: itemRes.data[0].id } : l))
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim()) {
      toast.error('Supplier name is required');
      return;
    }
    const validLines = lines.filter((l) => l.item_id && l.batch_no.trim() && l.qty > 0);
    if (validLines.length === 0) {
      toast.error('Add at least one valid batch line');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/stock/receipts', {
        warehouse_id: warehouseId,
        supplier_name: supplierName.trim(),
        receipt_date: receiptDate,
        notes: notes.trim() || null,
        idempotency_key: generateIdempotencyKey('rcp'),
        items: validLines.map((l) => ({
          item_id: l.item_id,
          batch_no: l.batch_no.trim(),
          expiry_date: l.expiry_date || null,
          item_unit_id: l.item_unit_id ? Number(l.item_unit_id) : null,
          qty: l.qty,
          buy_price: l.buy_price,
        })),
      });
      toast.success('Stock receipt recorded and batches updated');
      setSupplierName('');
      setNotes('');
      setLines([
        {
          item_id: items[0]?.id ?? 0,
          batch_no: '',
          expiry_date: '',
          item_unit_id: '',
          qty: 1,
          buy_price: 0,
        },
      ]);
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<ReceiptRow>[] = [
    { key: 'no', header: 'Receipt No', render: (r) => <span className="font-mono font-semibold text-slate-900">{r.receipt_no}</span> },
    { key: 'supplier', header: 'Supplier', render: (r) => r.supplier_name },
    { key: 'wh', header: 'Warehouse', render: (r) => r.warehouse_name ?? '—' },
    { key: 'date', header: 'Date', render: (r) => formatDate(r.receipt_date) },
    { key: 'notes', header: 'Notes', render: (r) => r.notes || '—' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Stock Receipts</h1>
        <p className="text-xs text-slate-500">
          Record incoming supplier deliveries, create/update batches, and increment stock balances
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-bold text-slate-900">New Stock Receipt</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-xs font-semibold text-slate-600">Warehouse *</label>
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Supplier Name *</label>
            <input
              required
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="e.g. PT Kimia Farma Trading"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Receipt Date *</label>
            <input
              type="date"
              required
              value={receiptDate}
              onChange={(e) => setReceiptDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Batch Lines
            </label>
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  {
                    item_id: items[0]?.id ?? 0,
                    batch_no: '',
                    expiry_date: '',
                    item_unit_id: '',
                    qty: 1,
                    buy_price: 0,
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add Line
            </button>
          </div>

          {lines.map((line, idx) => {
            const selectedItem = items.find((i) => i.id === line.item_id);
            return (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12 items-center"
              >
                <select
                  value={line.item_id}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) =>
                        i === idx
                          ? { ...l, item_id: Number(e.target.value), item_unit_id: '' }
                          : l
                      )
                    )
                  }
                  className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Batch No *"
                  value={line.batch_no}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, batch_no: e.target.value } : l))
                    )
                  }
                  className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono"
                />
                <input
                  type="date"
                  value={line.expiry_date}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, expiry_date: e.target.value } : l))
                    )
                  }
                  className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <select
                  value={line.item_unit_id}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, item_unit_id: e.target.value } : l))
                    )
                  }
                  className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">Base unit</option>
                  {selectedItem?.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unit_name} (×{u.qty_in_base})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={line.qty}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, qty: Number(e.target.value) } : l))
                    )
                  }
                  className="sm:col-span-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Buy price"
                  value={line.buy_price}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, buy_price: Number(e.target.value) } : l
                      )
                    )
                  }
                  className="sm:col-span-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes / supplier invoice reference…"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Post Stock Receipt
          </button>
        </div>
      </form>

      <DataTable
        columns={columns}
        data={receipts}
        rowKey={(r) => r.id}
        loading={loading}
        emptyMessage="No stock receipts recorded yet."
      />
    </div>
  );
}
