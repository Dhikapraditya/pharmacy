'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { DataTable, type DataTableColumn } from '@/components/DataTable';
import { ReceiptPrintView } from '@/components/ReceiptPrintView';
import { api } from '@/lib/api';
import { formatDateTime, formatIDR } from '@/lib/format';
import type { PaginationMeta, ReceiptData, SaleSummary } from '@/types/api';

export default function SalesHistoryPage() {
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState('');
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<SaleSummary[]>('/sales', {
        query: { page, limit: 20, channel: channel || undefined },
      });
      setSales(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, channel]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const handleReprint = async (saleId: number) => {
    const res = await api.get<ReceiptData>(`/sales/${saleId}/receipt`);
    setReceipt(res.data);
  };

  const columns: DataTableColumn<SaleSummary>[] = [
    {
      key: 'sale_no',
      header: 'Invoice',
      render: (s) => (
        <div>
          <p className="font-mono text-xs font-bold text-slate-900">{s.sale_no}</p>
          <p className="text-[11px] uppercase text-slate-500">{s.channel}</p>
        </div>
      ),
    },
    { key: 'date', header: 'Date', render: (s) => <span className="text-xs">{formatDateTime(s.created_at)}</span> },
    { key: 'customer', header: 'Customer', render: (s) => s.customer_name || 'Walk-in' },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
          {s.status}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Grand Total',
      render: (s) => <span className="font-bold text-slate-900">{formatIDR(s.grand_total)}</span>,
    },
    {
      key: 'actions',
      header: 'Receipt',
      render: (s) => (
        <button
          type="button"
          onClick={() => handleReprint(s.id)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5 text-brand-700" />
          Reprint
        </button>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Sales History</h1>
        <p className="text-xs text-slate-500">
          Browse completed POS &amp; online sales and reprint thermal receipts
        </p>
      </div>

      <DataTable
        columns={columns}
        data={sales}
        rowKey={(s) => s.id}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        toolbar={
          <div className="flex gap-2">
            <select
              value={channel}
              onChange={(e) => {
                setPage(1);
                setChannel(e.target.value);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="">All Channels</option>
              <option value="pos">POS</option>
              <option value="online">Online</option>
              <option value="sales_order">Sales Order</option>
            </select>
          </div>
        }
      />

      {receipt && <ReceiptPrintView receipt={receipt} asModal onClose={() => setReceipt(null)} />}
    </div>
  );
}
