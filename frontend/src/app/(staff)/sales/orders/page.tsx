'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatDateTime, formatIDR } from '@/lib/format';
import type { SaleSummary } from '@/types/api';

export default function OrdersQueuePage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <OrdersQueueView />
    </ProtectedRoute>
  );
}

function OrdersQueueView() {
  const { hasRole } = useAuth();
  const canVerify = hasRole('admin', 'pharmacist');
  const canShip = hasRole('admin', 'warehouse');

  const [orders, setOrders] = useState<SaleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<SaleSummary[]>('/sales', {
        query: { channel: 'online', limit: 50 },
      });
      setOrders(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleVerify = async (order: SaleSummary) => {
    await api.patch(`/orders/${order.id}/verify`, {
      payment_action: 'verify',
      prescription_action:
        order.prescription_status === 'pending_verification' ? 'approve' : 'skip',
    });
    toast.success(`Order ${order.sale_no} verified`);
    loadOrders();
  };

  const handleShip = async (order: SaleSummary) => {
    const tracking = window.prompt('Tracking number (optional):') ?? '';
    await api.post(`/orders/${order.id}/shipment`, {
      courier: 'Internal Courier',
      tracking_no: tracking.trim() || null,
    });
    toast.success(`Shipment created for ${order.sale_no}`);
    loadOrders();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Online Orders Queue</h1>
        <p className="text-xs text-slate-500">
          Verify payment/prescription and create shipments (converts reserved stock to deducted movement)
        </p>
      </div>

      <DataTable
        loading={loading}
        data={orders}
        rowKey={(o) => o.id}
        emptyMessage="No online orders found."
        columns={[
          { key: 'no', header: 'Order No', render: (o) => <span className="font-mono text-xs font-bold">{o.sale_no}</span> },
          { key: 'date', header: 'Date', render: (o) => <span className="text-xs">{formatDateTime(o.created_at)}</span> },
          { key: 'customer', header: 'Customer', render: (o) => o.customer_name || '—' },
          { key: 'total', header: 'Total', render: (o) => <span className="font-semibold">{formatIDR(o.grand_total)}</span> },
          {
            key: 'status',
            header: 'Status / Rx',
            render: (o) => (
              <div className="space-y-0.5">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase">
                  {o.status}
                </span>
                {o.prescription_status && o.prescription_status !== 'not_required' && (
                  <p className="text-[10px] text-amber-700 font-medium">
                    Rx: {o.prescription_status}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (o) => (
              <div className="flex flex-wrap gap-1.5">
                {canVerify && o.status === 'pending_payment' && (
                  <button
                    type="button"
                    onClick={() => handleVerify(o)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify
                  </button>
                )}
                {canShip && (o.status === 'paid' || o.status === 'preparing') && (
                  <button
                    type="button"
                    onClick={() => handleShip(o)}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Ship
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
