'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import { formatDate, formatDateTime, formatIDR } from '@/lib/format';
import type { ReceiptData } from '@/types/api';

interface ReceiptPrintViewProps {
  receipt: ReceiptData;
  onClose?: () => void;
  asModal?: boolean;
}

export function ReceiptPrintView({ receipt, onClose, asModal = false }: ReceiptPrintViewProps) {
  const handlePrint = () => {
    window.print();
  };

  const content = (
    <div className="receipt-print-area mx-auto w-full max-w-[340px] rounded-xl border border-slate-200 bg-white p-5 font-mono text-xs text-slate-900 shadow-sm">
      <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
        <p className="text-base font-bold tracking-tight">PHARMACARE APOTEK</p>
        <p className="text-[11px] text-slate-600">Pharmacy Management System</p>
        <p className="text-[10px] text-slate-500 mt-0.5">Official Sales Receipt</p>
      </div>

      <div className="space-y-1 border-b border-dashed border-slate-400 pb-3 mb-3 text-[11px]">
        <div className="flex justify-between gap-2">
          <span className="text-slate-600">Invoice</span>
          <span className="font-semibold text-right">{receipt.sale_no}</span>
        </div>
        {receipt.created_at && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Date</span>
            <span className="text-right">{formatDateTime(receipt.created_at)}</span>
          </div>
        )}
        {receipt.warehouse_name && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Outlet</span>
            <span className="text-right">{receipt.warehouse_name}</span>
          </div>
        )}
        {receipt.cashier_name && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Cashier</span>
            <span className="text-right">{receipt.cashier_name}</span>
          </div>
        )}
        {receipt.customer_name && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Customer</span>
            <span className="text-right">{receipt.customer_name}</span>
          </div>
        )}
        {receipt.prescription_no && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Rx No</span>
            <span className="text-right">{receipt.prescription_no}</span>
          </div>
        )}
        {receipt.doctor_name && (
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Doctor</span>
            <span className="text-right">{receipt.doctor_name}</span>
          </div>
        )}
      </div>

      {receipt.items && receipt.items.length > 0 && (
        <div className="space-y-2 border-b border-dashed border-slate-400 pb-3 mb-3">
          {receipt.items.map((item, i) => (
            <div key={i}>
              <div className="font-semibold leading-snug">{item.item_name}</div>
              <div className="flex justify-between text-[11px] text-slate-700">
                <span>
                  {item.qty} {item.unit_name} × {formatIDR(item.unit_price)}
                </span>
                <span className="font-medium">{formatIDR(item.line_total)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1 border-b border-dashed border-slate-400 pb-3 mb-3 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatIDR(receipt.subtotal)}</span>
        </div>
        {Number(receipt.discount_total) > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Discount</span>
            <span>-{formatIDR(receipt.discount_total)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Tax ({Number(receipt.tax_rate)}%)</span>
          <span>{formatIDR(receipt.tax_amount)}</span>
        </div>
        <div className="flex justify-between pt-1 border-t border-slate-300 text-sm font-bold">
          <span>GRAND TOTAL</span>
          <span>{formatIDR(receipt.grand_total)}</span>
        </div>
      </div>

      {receipt.payments && receipt.payments.length > 0 && (
        <div className="space-y-1 border-b border-dashed border-slate-400 pb-3 mb-3 text-[11px]">
          {receipt.payments.map((p, idx) => (
            <div key={idx} className="flex justify-between">
              <span className="uppercase">{p.method}</span>
              <span>{formatIDR(p.amount)}</span>
            </div>
          ))}
          {receipt.change !== undefined && Number(receipt.change) > 0 && (
            <div className="flex justify-between font-semibold">
              <span>Change</span>
              <span>{formatIDR(receipt.change)}</span>
            </div>
          )}
        </div>
      )}

      {receipt.allocated_batches && receipt.allocated_batches.length > 0 && (
        <div className="border-b border-dashed border-slate-400 pb-3 mb-3 text-[10px] text-slate-600">
          <p className="font-semibold uppercase mb-1">FEFO Batches Allocated</p>
          {receipt.allocated_batches.map((b, idx) => (
            <div key={idx} className="flex justify-between gap-2">
              <span>
                {b.batch_no} {b.expiry_date ? `(Exp ${formatDate(b.expiry_date)})` : ''}
              </span>
              <span>{b.qty_base} base</span>
            </div>
          ))}
        </div>
      )}

      <div className="text-center text-[10px] text-slate-500">
        <p>Thank you for trusting PharmaCare.</p>
        <p>Keep this receipt for return/warranty claims.</p>
      </div>

      <div className="no-print mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-brand-700 px-3 py-2 font-sans text-xs font-semibold text-white hover:bg-brand-800 transition"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 font-sans text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        )}
      </div>
    </div>
  );

  if (!asModal) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="relative w-full max-w-sm">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="no-print absolute -top-3 -right-3 rounded-full bg-white p-1.5 text-slate-600 shadow hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {content}
      </div>
    </div>
  );
}
