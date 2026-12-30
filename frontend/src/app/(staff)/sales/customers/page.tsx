'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import { formatIDR } from '@/lib/format';
import type { Customer, CustomerGroup } from '@/types/api';

export default function CustomersPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'cashier']}>
      <CustomersView />
    </ProtectedRoute>
  );
}

function CustomersView() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [groupId, setGroupId] = useState<string>('');
  const [creditLimit, setCreditLimit] = useState<number>(0);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, gRes] = await Promise.all([
        api.get<Customer[]>('/customers', { query: { limit: 100 } }),
        api.get<CustomerGroup[]>('/customer-groups', { silentError: true }),
      ]);
      setCustomers(cRes.data);
      setGroups(gRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/customers', {
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        customer_group_id: groupId ? Number(groupId) : null,
        credit_limit: creditLimit,
      });
      toast.success('Customer added');
      setName('');
      setPhone('');
      setEmail('');
      setCreditLimit(0);
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Customers</h1>
        <p className="text-xs text-slate-500">Customer master records, groups, and credit limits</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid grid-cols-1 gap-2 sm:grid-cols-6"
      >
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">Default Group</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <input type="number" min={0} value={creditLimit} onChange={(e) => setCreditLimit(Number(e.target.value))} placeholder="Credit limit" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add
        </button>
      </form>

      <DataTable
        loading={loading}
        data={customers}
        rowKey={(c) => c.id}
        columns={[
          { key: 'code', header: 'Code', render: (c) => <span className="font-mono text-xs font-semibold">{c.code}</span> },
          { key: 'name', header: 'Name', render: (c) => <span className="font-semibold text-slate-900">{c.name}</span> },
          { key: 'group', header: 'Group', render: (c) => c.customer_group_name || 'Regular' },
          { key: 'contact', header: 'Contact', render: (c) => <span className="text-xs text-slate-600">{c.phone || c.email || '—'}</span> },
          { key: 'credit', header: 'Credit Limit', render: (c) => formatIDR(c.credit_limit) },
        ]}
      />
    </div>
  );
}
