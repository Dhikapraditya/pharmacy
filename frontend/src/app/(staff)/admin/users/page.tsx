'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { api } from '@/lib/api';
import type { User, UserRole } from '@/types/api';

export default function AdminUsersPage() {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <AdminUsersView />
    </ProtectedRoute>
  );
}

function AdminUsersView() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get<User[]>('/users');
      setUsers(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/users', {
        username: username.trim(),
        email: email.trim() || null,
        full_name: fullName.trim(),
        password,
        role,
        is_active: true,
      });
      toast.success('Staff account created');
      setUsername('');
      setEmail('');
      setFullName('');
      setPassword('');
      loadUsers();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (u: User) => {
    await api.put(`/users/${u.id}`, { is_active: !u.is_active });
    toast.success(`${u.username} ${u.is_active ? 'deactivated' : 'activated'}`);
    loadUsers();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Users &amp; Staff Accounts</h1>
        <p className="text-xs text-slate-500">Manage staff credentials, roles, and active status</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid grid-cols-1 gap-2 sm:grid-cols-6"
      >
        <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="cashier">Cashier</option>
          <option value="pharmacist">Pharmacist</option>
          <option value="warehouse">Warehouse</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Create
        </button>
      </form>

      <DataTable
        loading={loading}
        data={users}
        rowKey={(u) => u.id}
        columns={[
          { key: 'username', header: 'Username', render: (u) => <span className="font-mono font-semibold">{u.username}</span> },
          { key: 'name', header: 'Full Name', render: (u) => u.full_name },
          { key: 'email', header: 'Email', render: (u) => u.email || '—' },
          { key: 'role', header: 'Role', render: (u) => <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-brand-700">{u.role}</span> },
          {
            key: 'active',
            header: 'Status',
            render: (u) => (
              <span className={`text-xs font-semibold ${u.is_active ? 'text-emerald-700' : 'text-rose-600'}`}>
                {u.is_active ? 'Active' : 'Inactive'}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (u) => (
              <button
                type="button"
                onClick={() => toggleActive(u)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {u.is_active ? 'Deactivate' : 'Activate'}
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
