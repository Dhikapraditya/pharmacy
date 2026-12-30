'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { DataTable, type DataTableColumn } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { StockBadge } from '@/components/StockBadge';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Warehouse } from '@/types/api';

interface StockRow {
  item_id: number;
  code: string;
  name: string;
  base_unit_code?: string;
  min_stock?: number;
  max_stock?: number;
  total_qty: number;
  sellable_qty: number;
  reserved_qty: number;
  available_qty: number;
  expired_qty?: number;
  stock_status: string;
}

interface BatchRow {
  batch_id: number;
  item_name: string;
  batch_no: string;
  warehouse_name?: string;
  expiry_date: string | null;
  qty: number;
  reserved_qty?: number;
}

export default function StockPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <StockOverviewView />
    </ProtectedRoute>
  );
}

function StockOverviewView() {
  const [tab, setTab] = useState<'summary' | 'low' | 'over' | 'expiring'>('summary');
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>('');
  const [rows, setRows] = useState<StockRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Warehouse[]>('/warehouses', { silentError: true })
      .then((r) => setWarehouses(r.data))
      .catch(() => {});
  }, []);

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      const q = warehouseId ? { warehouse_id: warehouseId } : undefined;
      if (tab === 'summary') {
        const res = await api.get<StockRow[]>('/stock', { query: q });
        setRows(Array.isArray(res.data) ? res.data : []);
      } else if (tab === 'low') {
        const res = await api.get<StockRow[]>('/stock/alerts/low', { query: q });
        setRows(Array.isArray(res.data) ? res.data : []);
      } else if (tab === 'over') {
        const res = await api.get<StockRow[]>('/stock/alerts/over', { query: q });
        setRows(Array.isArray(res.data) ? res.data : []);
      } else {
        const res = await api.get<BatchRow[]>('/stock/expiring', { query: q });
        setBatches(Array.isArray(res.data) ? res.data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [tab, warehouseId]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const stockCols: DataTableColumn<StockRow>[] = [
    {
      key: 'item',
      header: 'Medicine',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.code}</p>
        </div>
      ),
    },
    { key: 'total', header: 'Total', render: (r) => r.total_qty ?? 0 },
    { key: 'reserved', header: 'Reserved', render: (r) => r.reserved_qty ?? 0 },
    {
      key: 'available',
      header: 'Available',
      render: (r) => <span className="font-bold text-slate-900">{r.available_qty ?? 0}</span>,
    },
    {
      key: 'limits',
      header: 'Min / Max',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.min_stock ?? 0} / {r.max_stock ?? 0}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StockBadge status={r.stock_status || 'OK'} />,
    },
  ];

  const batchCols: DataTableColumn<BatchRow>[] = [
    { key: 'item', header: 'Medicine', render: (b) => <span className="font-semibold text-slate-900">{b.item_name}</span> },
    { key: 'batch', header: 'Batch No', render: (b) => <span className="font-mono text-xs">{b.batch_no}</span> },
    { key: 'wh', header: 'Warehouse', render: (b) => b.warehouse_name ?? '—' },
    { key: 'exp', header: 'Expiry Date', render: (b) => formatDate(b.expiry_date) },
    { key: 'qty', header: 'Qty', render: (b) => b.qty },
    {
      key: 'status',
      header: 'Status',
      render: (b) => {
        const expired = b.expiry_date && new Date(b.expiry_date).getTime() <= Date.now();
        return <StockBadge status={expired ? 'EXPIRED' : 'EXPIRING'} />;
      },
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Stock Balances &amp; Alerts</h1>
          <p className="text-xs text-slate-500">
            Real-time inventory availability (`available = qty - reserved_qty`), min/max &amp; expiry alerts
          </p>
        </div>
        <select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="">All Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'summary', label: 'All Stock' },
            { id: 'low', label: 'Low Stock Alerts' },
            { id: 'over', label: 'Overstock' },
            { id: 'expiring', label: 'Expiring / Expired' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-brand-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'expiring' ? (
        <DataTable
          columns={batchCols}
          data={batches}
          rowKey={(b, idx) => `${b.batch_id}-${idx}`}
          loading={loading}
          emptyMessage="No expiring or expired batches."
        />
      ) : (
        <DataTable
          columns={stockCols}
          data={rows}
          rowKey={(r, idx) => `${r.item_id}-${idx}`}
          loading={loading}
          emptyMessage="No matching stock records."
        />
      )}
    </div>
  );
}
