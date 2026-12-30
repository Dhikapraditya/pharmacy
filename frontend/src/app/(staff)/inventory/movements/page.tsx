'use client';

import React, { useEffect, useState } from 'react';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

interface MovementRow {
  id: number;
  created_at: string;
  warehouse_name?: string;
  item_name?: string;
  batch_no?: string;
  movement_type: string;
  qty_change: number;
  ref_table?: string | null;
  ref_id?: number | null;
  notes?: string | null;
}

export default function MovementsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <MovementsView />
    </ProtectedRoute>
  );
}

function MovementsView() {
  const [rows, setRows] = useState<MovementRow[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<MovementRow[]>('/stock/movements', {
        query: { movement_type: typeFilter || undefined, limit: 100 },
      })
      .then((r) => setRows(Array.isArray(r.data) ? r.data : []))
      .finally(() => setLoading(false));
  }, [typeFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Stock Movement Ledger</h1>
        <p className="text-xs text-slate-500">
          Append-only audit trail of every stock balance change
        </p>
      </div>

      <DataTable
        loading={loading}
        data={rows}
        rowKey={(r) => r.id}
        toolbar={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
          >
            <option value="">All Movement Types</option>
            <option value="receipt">Receipt</option>
            <option value="sale">Sale</option>
            <option value="sale_return">Sale Return</option>
            <option value="transfer_in">Transfer In</option>
            <option value="transfer_out">Transfer Out</option>
            <option value="adjustment">Adjustment</option>
          </select>
        }
        columns={[
          { key: 'time', header: 'Timestamp', render: (r) => <span className="text-xs">{formatDateTime(r.created_at)}</span> },
          { key: 'item', header: 'Medicine / Batch', render: (r) => <div><p className="font-semibold text-slate-900">{r.item_name ?? '—'}</p><p className="text-xs font-mono text-slate-500">{r.batch_no ?? '—'}</p></div> },
          { key: 'wh', header: 'Warehouse', render: (r) => r.warehouse_name ?? '—' },
          { key: 'type', header: 'Type', render: (r) => <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase">{r.movement_type}</span> },
          {
            key: 'qty',
            header: 'Qty Change',
            render: (r) => (
              <span className={`font-bold ${r.qty_change >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {r.qty_change > 0 ? `+${r.qty_change}` : r.qty_change}
              </span>
            ),
          },
          { key: 'notes', header: 'Notes', render: (r) => r.notes || '—' },
        ]}
      />
    </div>
  );
}
