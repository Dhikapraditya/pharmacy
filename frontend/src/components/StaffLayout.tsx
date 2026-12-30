'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardCheck,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Pill,
  Receipt,
  RotateCcw,
  ScanBarcode,
  Settings2,
  ShoppingBag,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/format';
import type { UserRole } from '@/types/api';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['admin', 'pharmacist', 'warehouse', 'cashier'],
      },
      {
        label: 'POS Terminal',
        href: '/pos',
        icon: ScanBarcode,
        roles: ['admin', 'pharmacist', 'cashier'],
      },
    ],
  },
  {
    title: 'Inventory (Module A)',
    items: [
      {
        label: 'Medicines & QR',
        href: '/inventory/items',
        icon: Pill,
        roles: ['admin', 'pharmacist', 'warehouse', 'cashier'],
      },
      {
        label: 'Stock & Alerts',
        href: '/inventory/stock',
        icon: Boxes,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
      {
        label: 'Stock Receipts',
        href: '/inventory/receipts',
        icon: PackagePlus,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
      {
        label: 'Masters',
        href: '/inventory/masters',
        icon: Package,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
      {
        label: 'Transfers',
        href: '/inventory/transfers',
        icon: ArrowLeftRight,
        roles: ['admin', 'warehouse', 'pharmacist'],
      },
      {
        label: 'Stock Opname',
        href: '/inventory/opnames',
        icon: ClipboardCheck,
        roles: ['admin', 'warehouse', 'pharmacist'],
      },
      {
        label: 'Adjustments',
        href: '/inventory/adjustments',
        icon: Settings2,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
      {
        label: 'Movement Ledger',
        href: '/inventory/movements',
        icon: History,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
    ],
  },
  {
    title: 'Sales (Module C)',
    items: [
      {
        label: 'Sales History',
        href: '/sales/history',
        icon: Receipt,
        roles: ['admin', 'pharmacist', 'warehouse', 'cashier'],
      },
      {
        label: 'Online Orders',
        href: '/sales/orders',
        icon: ShoppingBag,
        roles: ['admin', 'pharmacist', 'warehouse'],
      },
      {
        label: 'Returns',
        href: '/sales/returns',
        icon: RotateCcw,
        roles: ['admin', 'pharmacist', 'cashier'],
      },
      {
        label: 'Promotions',
        href: '/sales/promotions',
        icon: Tag,
        roles: ['admin', 'pharmacist', 'cashier'],
      },
      {
        label: 'Customers',
        href: '/sales/customers',
        icon: Users,
        roles: ['admin', 'cashier'],
      },
      {
        label: 'Receivables',
        href: '/sales/receivables',
        icon: Wallet,
        roles: ['admin', 'cashier'],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        label: 'Reports',
        href: '/reports',
        icon: BarChart3,
        roles: ['admin', 'pharmacist'],
      },
      {
        label: 'Users & Staff',
        href: '/admin/users',
        icon: Users,
        roles: ['admin'],
      },
    ],
  },
];

export function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/staff-login');
  };

  const role = user?.role;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white font-bold shadow">
            P+
          </div>
          <div>
            <p className="text-sm font-bold leading-none text-white">PharmaCare</p>
            <p className="text-[11px] text-slate-400 mt-1">Staff Portal</p>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => role && item.roles.includes(role));
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-brand-700 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
            <p className="truncate text-xs uppercase tracking-wide text-brand-400">
              {user?.role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col z-30">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-800">
              Pharmacy Management System
            </span>
          </div>
          <div className="flex items-center gap-2">
            {role && (role === 'admin' || role === 'pharmacist' || role === 'cashier') && (
              <Link
                href="/pos"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 transition"
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open POS</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 min-w-0">{children}</main>
      </div>
    </div>
  );
}
