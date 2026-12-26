import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Printer, X } from 'lucide-react';
import {
  formatDateTimeId,
  formatPaymentMethodLabel,
  formatRupiah,
  getStatusMeta,
  Order,
} from '../types/laundry';

interface ReceiptModalProps {
  order: Order | null;
  onClose: () => void;
}

export function ReceiptModal({ order, onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const trackingUrl = `${window.location.origin}/?track=${encodeURIComponent(
    order.trackingToken
  )}`;
  const statusMeta = getStatusMeta(order.status);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-xl overflow-hidden my-4">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Order Receipt & QR Code
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable white receipt paper ensures scannable QR and clean thermal printing */}
        <div className="p-4 sm:p-5 bg-slate-100/70 dark:bg-slate-950/60">
          <div
            id="printable-receipt"
            className="p-5 bg-white text-slate-900 rounded-xl border border-slate-200 space-y-4"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-4">
              <h2 className="text-lg font-bold tracking-tight text-[#0F2547]">
                D Laundry Express
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Professional & Hygienic Laundry Service
              </p>
              <p className="text-xs font-mono font-semibold text-slate-800 mt-2">
                {order.orderNumber}
              </p>
            </div>

            <div className="space-y-1.5 text-xs border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Customer</span>
                <span className="font-medium text-right">{order.customerName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Phone</span>
                <span className="font-mono tabular-nums text-right">
                  {order.customerPhone}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Drop-off Date</span>
                <span className="tabular-nums text-right">
                  {formatDateTimeId(order.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Est. Completion</span>
                <span className="font-medium tabular-nums text-right">
                  {formatDateTimeId(order.estimatedCompletion)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Status</span>
                <span className="font-medium text-right">{statusMeta.label}</span>
              </div>
            </div>

            <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between text-xs font-semibold text-slate-700">
                <span>{order.serviceName}</span>
                <span className="font-mono tabular-nums">{order.weightKg} kg</span>
              </div>
              <div className="space-y-1">
                {order.items.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex justify-between text-xs text-slate-600"
                  >
                    <span>{item.name}</span>
                    <span className="font-mono tabular-nums">
                      {item.qty} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
              {order.notes && (
                <p className="text-[11px] text-slate-500 pt-1">
                  Notes: {order.notes}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs border-b border-dashed border-slate-300 pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Total</span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatRupiah(order.totalPrice)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Paid ({formatPaymentMethodLabel(order.paymentMethod)})
                </span>
                <span className="font-mono tabular-nums text-emerald-700">
                  {formatRupiah(order.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1">
                <span>Remaining Balance</span>
                <span
                  className={`font-mono tabular-nums ${
                    order.remainingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {order.remainingBalance === 0
                    ? 'PAID'
                    : formatRupiah(order.remainingBalance)}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center pt-1 text-center">
              <div className="p-2.5 bg-white border border-slate-200 rounded-xl">
                <QRCodeSVG
                  value={trackingUrl}
                  size={132}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0F2547"
                />
              </div>
              <p className="text-xs font-mono font-semibold text-slate-900 mt-2.5 tracking-wide">
                Tracking Code: {order.trackingToken}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 max-w-[240px]">
                Scan the QR code above or enter the tracking code to monitor
                your laundry progress in real time.
              </p>
            </div>
          </div>
        </div>

        <div className="no-print px-5 py-4 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Link Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Tracking Link
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
