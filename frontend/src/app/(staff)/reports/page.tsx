'use client';

import React, { useState } from 'react';
import { BarChart3, Loader2 } from 'lucide-react';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatIDR } from '@/lib/format';

export default function ReportsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist']}>
      <ReportsView />
    </ProtectedRoute>
  );
}

function ReportsView() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(monthAgo);
  const [dateTo, setDateTo] = useState(today);
  const [groupBy, setGroupBy] = useState<'daily' | 'monthly' | 'by_item' | 'by_customer'>('daily');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);

  const runReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.get<{ rows?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
        '/reports/sales',
        { query: { date_from: dateFrom, date_to: dateTo, group_by: groupBy } }
      );
      if (Array.isArray(res.data)) {
        setRows(res.data);
      } else if (res.data && Array.isArray(res.data.rows)) {
        setRows(res.data.rows);
      } else {
        setRows([]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Sales &amp; Financial Reports</h1>
        <p className="text-xs text-slate-500">Live SQL aggregations by date, item, or customer</p>
      </div>

      <form
        onSubmit={runReport}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Group By</label>
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'daily' | 'monthly' | 'by_item' | 'by_customer')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
            <option value="by_item">By Item</option>
            <option value="by_customer">By Customer</option>
          </select>
        </div>
        <button type="submit" disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}
          Generate Report
        </button>
      </form>

      <DataTable
        loading={loading}
        data={rows}
        rowKey={(_, idx) => idx}
        emptyMessage="Select a date range and click Generate Report."
        columns={[
          {
            key: 'label',
            header: 'Period / Name',
            render: (r) =>
              String(r.period ?? r.item_name ?? r.customer_name ?? '—'),
          },
          {
            key: 'tx',
            header: 'Transactions / Qty',
            render: (r) => String(r.tx_count ?? r.total_qty ?? r.qty_sold ?? 0),
          },
          {
            key: 'total',
            header: 'Revenue / Total',
            render: (r) => (
              <span className="font-bold text-slate-900">
                {formatIDR(Number(r.grand_total ?? r.revenue ?? r.total_sales ?? 0))}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
