'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/DataTable';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { Brand, Category, Unit, Warehouse } from '@/types/api';

type Tab = 'categories' | 'brands' | 'units' | 'warehouses';

export default function MastersPage() {
  return (
    <ProtectedRoute allowedRoles={['admin', 'pharmacist', 'warehouse']}>
      <MastersView />
    </ProtectedRoute>
  );
}

function MastersView() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');

  const [tab, setTab] = useState<Tab>('categories');
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [extra, setExtra] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [c, b, u, w] = await Promise.all([
        api.get<Category[]>('/categories'),
        api.get<Brand[]>('/brands'),
        api.get<Unit[]>('/units'),
        api.get<Warehouse[]>('/warehouses'),
      ]);
      setCategories(c.data);
      setBrands(b.data);
      setUnits(u.data);
      setWarehouses(w.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (tab === 'categories') {
      await api.post('/categories', { name: name.trim(), description: extra.trim() || null });
    } else if (tab === 'brands') {
      await api.post('/brands', { name: name.trim() });
    } else if (tab === 'units') {
      await api.post('/units', { code: code.trim(), name: name.trim() });
    } else {
      await api.post('/warehouses', {
        code: code.trim(),
        name: name.trim(),
        address: extra.trim() || null,
      });
    }
    toast.success(`Created ${tab.slice(0, -1)}`);
    setName('');
    setCode('');
    setExtra('');
    loadAll();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Inventory Master Data</h1>
        <p className="text-xs text-slate-500">Categories, brands, packaging units, and warehouses</p>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {(['categories', 'brands', 'units', 'warehouses'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`capitalize rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t
                ? 'bg-brand-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {isAdmin && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col gap-2 sm:flex-row"
        >
          {(tab === 'units' || tab === 'warehouses') && (
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={tab === 'units' ? 'Code (e.g. TAB)' : 'Code (e.g. WH2)'}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-40"
            />
          )}
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`New ${tab.slice(0, -1)} name`}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {(tab === 'categories' || tab === 'warehouses') && (
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              placeholder={tab === 'categories' ? 'Description (optional)' : 'Address (optional)'}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          )}
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      )}

      {tab === 'categories' && (
        <DataTable
          loading={loading}
          data={categories}
          rowKey={(r) => r.id}
          columns={[
            { key: 'id', header: 'ID', render: (r) => r.id },
            { key: 'name', header: 'Name', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
            { key: 'desc', header: 'Description', render: (r) => r.description || '—' },
          ]}
        />
      )}
      {tab === 'brands' && (
        <DataTable
          loading={loading}
          data={brands}
          rowKey={(r) => r.id}
          columns={[
            { key: 'id', header: 'ID', render: (r) => r.id },
            { key: 'name', header: 'Brand Name', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
          ]}
        />
      )}
      {tab === 'units' && (
        <DataTable
          loading={loading}
          data={units}
          rowKey={(r) => r.id}
          columns={[
            { key: 'code', header: 'Code', render: (r) => <span className="font-mono font-semibold">{r.code}</span> },
            { key: 'name', header: 'Unit Name', render: (r) => r.name },
          ]}
        />
      )}
      {tab === 'warehouses' && (
        <DataTable
          loading={loading}
          data={warehouses}
          rowKey={(r) => r.id}
          columns={[
            { key: 'code', header: 'Code', render: (r) => <span className="font-mono font-semibold">{r.code}</span> },
            { key: 'name', header: 'Name', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
            { key: 'addr', header: 'Address', render: (r) => r.address || '—' },
          ]}
        />
      )}
    </div>
  );
}
