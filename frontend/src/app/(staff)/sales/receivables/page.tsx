'use client';

import React, { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatDate, formatIDR } from '@/lib/format';

interface ReceivableRow {
  sale_id: number;
  sale_no: string;
  customer_name: string;
  grand_total: number;
  paid_total: number;
  balance: number;
  due_date: string | null;
}

export default function ReceivablesPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'cashier']}>
      <ReceivablesView />
    </ProtectedRoute>
  );
}

function ReceivablesView() {
  const [rows, setRows] = useState<ReceivableRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get<ReceivableRow[]>('/receivables');
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePayInstallment = async (row: ReceivableRow) => {
    const raw = window.prompt(
      `Enter payment amount for ${row.sale_no} (max ${row.balance}):`,
      String(row.balance)
    );
    if (!raw) return;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Invalid amount');
      return;
    }
    await api.post(`/sales/${row.sale_id}/payments`, {
      method: 'cash',
      amount,
    });
    toast.success('Installment payment recorded');
    loadData();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Customer Receivables</h1>
        <p className="text-xs text-slate-500">Unpaid credit invoices (`v_receivables`) and installment collection</p>
      </div>

      <DataTable
        loading={loading}
        data={rows}
        rowKey={(r) => r.sale_id}
        emptyMessage="No unpaid receivables."
        columns={[
          { key: 'no', header: 'Invoice', render: (r) => <span className="font-mono text-xs font-bold">{r.sale_no}</span> },
          { key: 'customer', header: 'Customer', render: (r) => r.customer_name },
          { key: 'due', header: 'Due Date', render: (r) => formatDate(r.due_date) },
          { key: 'total', header: 'Grand Total', render: (r) => formatIDR(r.grand_total) },
          { key: 'paid', header: 'Paid', render: (r) => formatIDR(r.paid_total) },
          { key: 'balance', header: 'Balance', render: (r) => <span className="font-bold text-rose-600">{formatIDR(r.balance)}</span> },
          {
            key: 'action',
            header: 'Collect',
            render: (r) => (
              <button
                type="button"
                onClick={() => handlePayInstallment(r)}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
              >
                <Wallet className="h-3.5 w-3.5" />
                Record Payment
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
