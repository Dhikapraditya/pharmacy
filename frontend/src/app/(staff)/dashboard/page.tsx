'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  PackageX,
  ScanBarcode,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { StockBadge } from '@/components/StockBadge';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatDate, formatIDR } from '@/lib/format';
import type { DashboardKpis } from '@/types/api';

interface LowStockItem {
  item_id: number;
  code: string;
  name: string;
  min_stock: number;
  sellable_qty: number;
  available_qty: number;
  stock_status: string;
}

interface ExpiringBatch {
  batch_id: number;
  item_name: string;
  batch_no: string;
  warehouse_name?: string;
  expiry_date: string;
  qty: number;
  days_to_expiry?: number;
}

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [expiring, setExpiring] = useState<ExpiringBatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const tasks: Promise<unknown>[] = [];

        if (hasRole('admin', 'pharmacist')) {
          tasks.push(
            api
              .get<DashboardKpis>('/reports/dashboard', { silentError: true })
              .then((r) => setKpis(r.data))
              .catch(() => {})
          );
        }

        if (hasRole('admin', 'pharmacist', 'warehouse')) {
          tasks.push(
            api
              .get<LowStockItem[]>('/stock/alerts/low', { silentError: true })
              .then((r) => setLowStock(Array.isArray(r.data) ? r.data.slice(0, 8) : []))
              .catch(() => {})
          );
        }

        tasks.push(
          api
            .get<ExpiringBatch[]>('/stock/expiring', { silentError: true })
            .then((r) => setExpiring(Array.isArray(r.data) ? r.data.slice(0, 8) : []))
            .catch(() => {})
        );

        await Promise.all(tasks);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [hasRole]);

  const cards = [
    {
      label: 'Sales Today',
      value: kpis ? formatIDR(kpis.sales_today.revenue) : '—',
      sub: kpis ? `${kpis.sales_today.transactions} transactions` : 'Admin / Pharmacist view',
      icon: DollarSign,
      color: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Monthly Revenue',
      value: kpis ? formatIDR(kpis.sales_month.revenue) : '—',
      sub: kpis ? `${kpis.sales_month.transactions} transactions` : 'Current month',
      icon: TrendingUp,
      color: 'text-brand-700 bg-brand-50',
    },
    {
      label: 'Low Stock Alerts',
      value: kpis ? String(kpis.low_stock_items) : String(lowStock.length),
      sub: 'Items below min stock',
      icon: PackageX,
      color: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Expiring / Expired',
      value: kpis
        ? `${kpis.expiring_soon_batches} / ${kpis.expired_batches}`
        : String(expiring.length),
      sub: kpis ? `Within ${kpis.expiry_alert_days} days` : 'Batches needing attention',
      icon: Clock,
      color: 'text-rose-700 bg-rose-50',
    },
    {
      label: 'Pending Online Orders',
      value: kpis ? String(kpis.pending_online_orders) : '—',
      sub: 'Awaiting verify / ship',
      icon: ShoppingBag,
      color: 'text-sky-700 bg-sky-50',
    },
    {
      label: 'Receivables Balance',
      value: kpis ? formatIDR(kpis.receivables.total_balance) : '—',
      sub: kpis ? `${kpis.receivables.unpaid_invoices} unpaid invoices` : 'Credit sales',
      icon: Wallet,
      color: 'text-violet-700 bg-violet-50',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Welcome back, {user?.full_name}
          </h1>
          <p className="text-xs text-slate-500">
            Live pharmacy operations overview · Role:{' '}
            <span className="font-semibold uppercase text-brand-700">{user?.role}</span>
          </p>
        </div>

        {hasRole('admin', 'pharmacist', 'cashier') && (
          <Link
            href="/pos"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 transition"
          >
            <ScanBarcode className="h-4 w-4" />
            Launch POS Terminal
          </Link>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex items-start justify-between gap-4"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {loading ? '…' : card.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
              </div>
              <div className={`rounded-xl p-3 ${card.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Alerts Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {hasRole('admin', 'pharmacist', 'warehouse') && (
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-bold text-slate-900">Low Stock Alerts</h2>
              </div>
              <Link
                href="/inventory/stock"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {lowStock.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                All items are above minimum stock levels.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {lowStock.map((item, idx) => (
                  <li
                    key={item.item_id ?? idx}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.code} · Min: {item.min_stock} · Avail: {item.available_qty ?? item.sellable_qty}
                      </p>
                    </div>
                    <StockBadge status="LOW" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-rose-600" />
              <h2 className="text-sm font-bold text-slate-900">Expiring &amp; Expired Batches</h2>
            </div>
            {hasRole('admin', 'pharmacist', 'warehouse') && (
              <Link
                href="/inventory/stock"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                Inspect <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
          {expiring.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              No batches expiring soon.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {expiring.map((b, idx) => {
                const isExpired =
                  b.expiry_date && new Date(b.expiry_date).getTime() <= Date.now();
                return (
                  <li
                    key={`${b.batch_id ?? idx}-${b.batch_no}`}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{b.item_name}</p>
                      <p className="text-xs text-slate-500">
                        Batch {b.batch_no} · Exp {formatDate(b.expiry_date)} · Qty {b.qty}
                      </p>
                    </div>
                    <StockBadge status={isExpired ? 'EXPIRED' : 'EXPIRING'} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
