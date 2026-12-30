'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatDate, formatIDR } from '@/lib/format';
import type { Promotion } from '@/types/api';

export default function PromotionsPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'cashier']}>
      <PromotionsView />
    </ProtectedRoute>
  );
}

function PromotionsView() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');

  const [promos, setPromos] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minPurchase, setMinPurchase] = useState<number>(0);
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [endsAt, setEndsAt] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16)
  );

  const loadPromos = async () => {
    setLoading(true);
    try {
      const res = await api.get<Promotion[]>('/promotions');
      setPromos(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromos();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/promotions', {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        discount_type: discountType,
        discount_value: discountValue,
        min_purchase: minPurchase,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        is_active: true,
      });
      toast.success('Promotion created');
      setCode('');
      setName('');
      loadPromos();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Promotions &amp; Vouchers</h1>
        <p className="text-xs text-slate-500">Manage discount vouchers validated on the backend</p>
      </div>

      {isAdmin && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-3 sm:grid-cols-6 items-end"
        >
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (HEMAT10)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase font-mono" />
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Promo name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="percent">Percent (%)</option>
            <option value="fixed">Fixed (Rp)</option>
          </select>
          <input type="number" min={1} value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value))} placeholder="Value" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="number" min={0} value={minPurchase} onChange={(e) => setMinPurchase(Number(e.target.value))} placeholder="Min purchase" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create
          </button>
          <div className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-600">
            <span>Starts</span>
            <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5" />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-600">
            <span>Ends</span>
            <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5" />
          </div>
        </form>
      )}

      <DataTable
        loading={loading}
        data={promos}
        rowKey={(p) => p.id}
        columns={[
          { key: 'code', header: 'Code', render: (p) => <span className="font-mono font-bold text-brand-700">{p.code}</span> },
          { key: 'name', header: 'Name', render: (p) => p.name },
          {
            key: 'value',
            header: 'Discount',
            render: (p) =>
              p.discount_type === 'percent' ? `${p.discount_value}%` : formatIDR(p.discount_value),
          },
          { key: 'min', header: 'Min Purchase', render: (p) => formatIDR(p.min_purchase) },
          { key: 'period', header: 'Valid Until', render: (p) => formatDate(p.ends_at) },
          { key: 'usage', header: 'Usage', render: (p) => `${p.used_count} / ${p.usage_limit ?? '∞'}` },
        ]}
      />
    </div>
  );
}
