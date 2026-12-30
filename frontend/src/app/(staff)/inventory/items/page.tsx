'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Printer, QrCode, Search, Trash2, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/DataTable';
import { StockBadge } from '@/components/StockBadge';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { cn, drugClassBadgeColor, drugClassLabel, formatIDR } from '@/lib/format';
import type {
  Brand,
  Category,
  DrugClass,
  Item,
  PaginationMeta,
  Unit,
} from '@/types/api';

interface UnitDraft {
  unit_id: number;
  qty_in_base: number;
  barcode: string;
  sell_price: number;
  is_default_sale: boolean;
}

export default function ItemsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('admin', 'pharmacist');

  const [items, setItems] = useState<Item[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [qrModal, setQrModal] = useState<{ item: Item } | null>(null);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [brandId, setBrandId] = useState<string>('');
  const [baseUnitId, setBaseUnitId] = useState<number>(0);
  const [drugClass, setDrugClass] = useState<DrugClass>('free');
  const [buyPrice, setBuyPrice] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(0);
  const [maxStock, setMaxStock] = useState<number>(100);
  const [unitDrafts, setUnitDrafts] = useState<UnitDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const loadItems = useCallback(async (targetPage = page, q = search) => {
    setLoading(true);
    try {
      const res = await api.get<Item[]>('/items', {
        query: { page: targetPage, limit: 15, search: q.trim() || undefined },
      });
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadItems(page, search);
  }, [page, loadItems]);

  useEffect(() => {
    Promise.all([
      api.get<Category[]>('/categories', { silentError: true }).then((r) => setCategories(r.data)),
      api.get<Brand[]>('/brands', { silentError: true }).then((r) => setBrands(r.data)),
      api.get<Unit[]>('/units', { silentError: true }).then((r) => setUnits(r.data)),
    ]).catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setCode('');
    setName('');
    setGenericName('');
    setCategoryId(categories[0]?.id ?? 0);
    setBrandId('');
    const defaultUnitId = units[0]?.id ?? 0;
    setBaseUnitId(defaultUnitId);
    setDrugClass('free');
    setBuyPrice(0);
    setMinStock(10);
    setMaxStock(500);
    setUnitDrafts(
      defaultUnitId
        ? [
            {
              unit_id: defaultUnitId,
              qty_in_base: 1,
              barcode: '',
              sell_price: 0,
              is_default_sale: true,
            },
          ]
        : []
    );
    setModalOpen(true);
  };

  const openEditModal = (item: Item) => {
    setEditingItem(item);
    setCode(item.code);
    setName(item.name);
    setGenericName(item.generic_name ?? '');
    setCategoryId(item.category_id);
    setBrandId(item.brand_id ? String(item.brand_id) : '');
    setBaseUnitId(item.base_unit_id);
    setDrugClass(item.drug_class);
    setBuyPrice(Number(item.buy_price ?? 0));
    setMinStock(Number(item.min_stock ?? 0));
    setMaxStock(Number(item.max_stock ?? 0));
    setUnitDrafts(
      item.units.map((u) => ({
        unit_id: u.unit_id,
        qty_in_base: u.qty_in_base,
        barcode: u.barcode ?? '',
        sell_price: Number(u.sell_price),
        is_default_sale: u.is_default_sale,
      }))
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !categoryId || !baseUnitId) {
      toast.error('Please fill required medicine fields');
      return;
    }
    if (maxStock < minStock) {
      toast.error('Max stock must be >= Min stock');
      return;
    }

    const payload = {
      code: code.trim(),
      name: name.trim(),
      generic_name: genericName.trim() || null,
      category_id: categoryId,
      brand_id: brandId ? Number(brandId) : null,
      base_unit_id: baseUnitId,
      drug_class: drugClass,
      buy_price: buyPrice,
      min_stock: minStock,
      max_stock: maxStock,
      units: unitDrafts.map((u) => ({
        unit_id: u.unit_id,
        qty_in_base: u.qty_in_base,
        barcode: u.barcode.trim() || null,
        sell_price: u.sell_price,
        is_default_sale: u.is_default_sale,
      })),
    };

    setSaving(true);
    try {
      if (editingItem) {
        await api.put(`/items/${editingItem.id}`, payload);
        toast.success('Medicine updated');
      } else {
        await api.post('/items', payload);
        toast.success('Medicine created');
      }
      setModalOpen(false);
      loadItems(page, search);
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<Item>[] = [
    {
      key: 'name',
      header: 'Medicine',
      render: (item) => (
        <div>
          <p className="font-semibold text-slate-900">{item.name}</p>
          <p className="text-xs text-slate-500">
            {item.code} {item.generic_name ? `· ${item.generic_name}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category / Class',
      render: (item) => (
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-700">{item.category_name}</p>
          <span
            className={cn(
              'inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold',
              drugClassBadgeColor(item.drug_class)
            )}
          >
            {drugClassLabel(item.drug_class)}
          </span>
        </div>
      ),
    },
    {
      key: 'units',
      header: 'Packaging & Barcodes',
      render: (item) => (
        <div className="space-y-1">
          {item.units.map((u) => (
            <div key={u.id} className="text-xs text-slate-700">
              <span className="font-semibold">{u.unit_name}</span> ({u.qty_in_base} base) ·{' '}
              {formatIDR(u.sell_price)}
              {u.barcode && (
                <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                  [{u.barcode}]
                </span>
              )}
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Available',
      render: (item) => (
        <div className="flex flex-col gap-1">
          <span className="font-semibold text-slate-900">
            {item.available_qty} {item.base_unit_code}
          </span>
          {item.stock_status && <StockBadge status={item.stock_status} />}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'whitespace-nowrap',
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQrModal({ item })}
            title="View / Print QR Codes"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <QrCode className="h-3.5 w-3.5 text-brand-700" />
            QR
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => openEditModal(item)}
              title="Edit Medicine"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Medicine Master &amp; QR Labels</h1>
          <p className="text-xs text-slate-500">
            Manage items, packaging units (`item_units`), barcodes, and printable QR codes
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <Plus className="h-4 w-4" />
            Add Medicine
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(i) => i.id}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        toolbar={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              loadItems(1, search);
            }}
            className="flex w-full max-w-md gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine name, code, generic…"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Search
            </button>
          </form>
        }
      />

      {/* QR Label Display & Print Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">{qrModal.item.name}</h2>
                <p className="text-xs text-slate-500">
                  Packaging QR codes encoding `item_units.barcode`
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {qrModal.item.units.map((u) => {
                const payload = u.barcode || `PHM-${qrModal.item.code}-${u.unit_code}`;
                return (
                  <div
                    key={u.id}
                    className="qr-print-area flex flex-col items-center rounded-xl border border-slate-200 p-4 text-center"
                  >
                    <QRCodeCanvas value={payload} size={128} includeMargin />
                    <p className="mt-2 text-xs font-bold text-slate-900">{qrModal.item.name}</p>
                    <p className="text-[11px] text-slate-600">
                      {u.unit_name} ({u.qty_in_base} base) · {formatIDR(u.sell_price)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-semibold text-slate-800">
                      {payload}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
              >
                <Printer className="h-4 w-4" />
                Print QR Labels
              </button>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Medicine Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingItem ? 'Edit Medicine' : 'Create Medicine'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">Item Code *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Medicine Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Generic Name</label>
                <input
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Drug Class *</label>
                <select
                  value={drugClass}
                  onChange={(e) => setDrugClass(e.target.value as DrugClass)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="free">OTC (Free)</option>
                  <option value="limited_free">Limited OTC</option>
                  <option value="prescription">Prescription (Rx)</option>
                  <option value="narcotic_psychotropic">Narcotic / Psychotropic</option>
                  <option value="non_drug">Non-Drug</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Category *</label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Brand</label>
                <select
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">— None —</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Base Unit *</label>
                <select
                  required
                  value={baseUnitId}
                  onChange={(e) => setBaseUnitId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Buy Price (base)</label>
                <input
                  type="number"
                  min={0}
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Min Stock</label>
                <input
                  type="number"
                  min={0}
                  value={minStock}
                  onChange={(e) => setMinStock(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Max Stock</label>
                <input
                  type="number"
                  min={0}
                  value={maxStock}
                  onChange={(e) => setMaxStock(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Packaging units */}
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Packaging Units &amp; Barcodes
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setUnitDrafts((prev) => [
                      ...prev,
                      {
                        unit_id: units[0]?.id ?? 1,
                        qty_in_base: 1,
                        barcode: '',
                        sell_price: 0,
                        is_default_sale: false,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Unit
                </button>
              </div>
              {unitDrafts.map((u, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-12 items-center"
                >
                  <select
                    value={u.unit_id}
                    onChange={(e) =>
                      setUnitDrafts((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, unit_id: Number(e.target.value) } : row
                        )
                      )
                    }
                    className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    {units.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    placeholder="Qty base"
                    value={u.qty_in_base}
                    onChange={(e) =>
                      setUnitDrafts((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, qty_in_base: Number(e.target.value) } : row
                        )
                      )
                    }
                    className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Barcode"
                    value={u.barcode}
                    onChange={(e) =>
                      setUnitDrafts((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, barcode: e.target.value } : row
                        )
                      )
                    }
                    className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Sell price"
                    value={u.sell_price}
                    onChange={(e) =>
                      setUnitDrafts((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, sell_price: Number(e.target.value) } : row
                        )
                      )
                    }
                    className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setUnitDrafts((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingItem ? 'Update Medicine' : 'Create Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
