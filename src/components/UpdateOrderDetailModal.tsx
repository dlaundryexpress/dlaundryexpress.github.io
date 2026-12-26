import React, { useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Package,
  Phone,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import {
  formatDateTimeId,
  formatPaymentMethodLabel,
  formatRupiah,
  getPublicUpdateStatus,
  getStatusMeta,
  Order,
  OrderStatus,
  PublicFeedItem,
  PublicUpdateStatusKey,
  WORKFLOW_STEPS,
} from '../types/laundry';
import { LaundryStepIllustration } from './LaundryDecor';
import { StatusBadge } from './StatusBadge';

export interface DisplayPublicUpdateItem extends PublicFeedItem {
  isSample?: boolean;
}

export interface DisplayAdminOrder extends Order {
  isSample?: boolean;
}

const THREE_STAGE_STEPS: Array<{
  key: PublicUpdateStatusKey;
  shortLabel: string;
  fullLabel: string;
}> = [
  {
    key: 'pending',
    shortLabel: 'Not Started',
    fullLabel: 'Order Not Started Yet',
  },
  {
    key: 'processing',
    shortLabel: 'In Progress',
    fullLabel: 'Order In Progress',
  },
  {
    key: 'ready',
    shortLabel: 'Ready',
    fullLabel: 'Order Ready for Pickup',
  },
];

function createRelativeIso(hoursOffset: number): string {
  return new Date(Date.now() + hoursOffset * 3600 * 1000).toISOString();
}

export function buildSamplePublicUpdates(): DisplayPublicUpdateItem[] {
  return [
    {
      orderId: 'sample_pub_pending',
      orderNumber: 'ORD-SMP-01',
      serviceName: 'Regular Full Service',
      weightKg: 3.5,
      status: 'received',
      estimatedCompletion: createRelativeIso(36),
      createdAt: createRelativeIso(-1),
      updatedAt: createRelativeIso(-0.5),
      isSample: true,
    },
    {
      orderId: 'sample_pub_processing',
      orderNumber: 'ORD-SMP-02',
      serviceName: 'Express Full Service (6 Hours)',
      weightKg: 4,
      status: 'washing',
      estimatedCompletion: createRelativeIso(5),
      createdAt: createRelativeIso(-2),
      updatedAt: createRelativeIso(-0.2),
      isSample: true,
    },
    {
      orderId: 'sample_pub_ready',
      orderNumber: 'ORD-SMP-05',
      serviceName: 'Bedcover & Jumbo Blanket Wash',
      weightKg: 2,
      status: 'ready',
      estimatedCompletion: createRelativeIso(0),
      createdAt: createRelativeIso(-8),
      updatedAt: createRelativeIso(-0.1),
      isSample: true,
    },
  ];
}

export function buildSampleAdminOrders(): DisplayAdminOrder[] {
  const tPending = createRelativeIso(-0.5);
  const tWashStart = createRelativeIso(-2);
  const tWashNow = createRelativeIso(-0.2);
  const tReadyBase = createRelativeIso(-6);
  const tReadyNow = createRelativeIso(-0.1);

  return [
    {
      id: 'sample_adm_pending',
      orderNumber: 'ORD-SMP-01',
      trackingToken: 'DLX-SMP001AA',
      customerName: 'Budi Pratama',
      customerPhone: '081200001001',
      items: [{ name: 'Daily Shirts & Pants', qty: 3.5, unit: 'kg' }],
      itemsSummary: 'Daily Shirts & Pants (3.5 kg)',
      weightKg: 3.5,
      serviceId: 'srv_cuci_komplit_reguler',
      serviceName: 'Regular Full Service',
      totalPrice: 28000,
      paidAmount: 0,
      remainingBalance: 28000,
      paymentMethod: 'Belum Bayar',
      estimatedCompletion: createRelativeIso(36),
      notes: 'Presentation sample for the Not Started status.',
      status: 'received',
      statusHistory: [
        {
          status: 'received',
          label: 'Order Received',
          timestampIso: tPending,
          workerId: 'sample_worker',
          workerName: 'Counter Staff (Sample)',
        },
      ],
      lastWorkerName: 'Counter Staff (Sample)',
      createdBy: 'sample',
      createdAt: tPending,
      updatedAt: tPending,
      isSample: true,
    },
    {
      id: 'sample_adm_processing',
      orderNumber: 'ORD-SMP-02',
      trackingToken: 'DLX-SMP002BB',
      customerName: 'Siti Rahmawati',
      customerPhone: '081200001002',
      items: [{ name: 'Work Shirts & Hijabs', qty: 4, unit: 'kg' }],
      itemsSummary: 'Work Shirts & Hijabs (4 kg)',
      weightKg: 4,
      serviceId: 'srv_cuci_komplit_express',
      serviceName: 'Express Full Service (6 Hours)',
      totalPrice: 60000,
      paidAmount: 60000,
      remainingBalance: 0,
      paymentMethod: 'QRIS',
      estimatedCompletion: createRelativeIso(5),
      notes: 'Presentation sample for the In Progress status.',
      status: 'washing',
      statusHistory: [
        {
          status: 'received',
          label: 'Order Received',
          timestampIso: tWashStart,
          workerId: 'sample_worker',
          workerName: 'Counter Staff (Sample)',
        },
        {
          status: 'washing',
          label: 'Washing',
          timestampIso: tWashNow,
          workerId: 'sample_worker',
          workerName: 'Washer Staff (Sample)',
        },
      ],
      lastWorkerName: 'Washer Staff (Sample)',
      createdBy: 'sample',
      createdAt: tWashStart,
      updatedAt: tWashNow,
      isSample: true,
    },
    {
      id: 'sample_adm_ready',
      orderNumber: 'ORD-SMP-05',
      trackingToken: 'DLX-SMP005EE',
      customerName: 'Deni Kurniawan',
      customerPhone: '081200001005',
      items: [{ name: 'King Size Bedcover', qty: 2, unit: 'pcs' }],
      itemsSummary: 'King Size Bedcover (2 pcs)',
      weightKg: 2,
      serviceId: 'srv_bedcover_jumbo',
      serviceName: 'Bedcover & Jumbo Blanket Wash',
      totalPrice: 70000,
      paidAmount: 50000,
      remainingBalance: 20000,
      paymentMethod: 'QRIS',
      estimatedCompletion: createRelativeIso(0),
      notes: 'Presentation sample for the Ready for Pickup status.',
      status: 'ready',
      statusHistory: [
        {
          status: 'received',
          label: 'Order Received',
          timestampIso: tReadyBase,
          workerId: 'sample_worker',
          workerName: 'Counter Staff (Sample)',
        },
        {
          status: 'washing',
          label: 'Washing',
          timestampIso: createRelativeIso(-5),
          workerId: 'sample_worker',
          workerName: 'Washer Staff (Sample)',
        },
        {
          status: 'drying',
          label: 'Drying',
          timestampIso: createRelativeIso(-3.5),
          workerId: 'sample_worker',
          workerName: 'Dryer Staff (Sample)',
        },
        {
          status: 'ironing',
          label: 'Ironing',
          timestampIso: createRelativeIso(-1.5),
          workerId: 'sample_worker',
          workerName: 'Ironing Staff (Sample)',
        },
        {
          status: 'ready',
          label: 'Ready for Pickup',
          timestampIso: tReadyNow,
          workerId: 'sample_worker',
          workerName: 'Counter Staff (Sample)',
        },
      ],
      lastWorkerName: 'Counter Staff (Sample)',
      createdBy: 'sample',
      createdAt: tReadyBase,
      updatedAt: tReadyNow,
      isSample: true,
    },
  ];
}

function getThreeStageIndex(status: OrderStatus): number {
  const key = getPublicUpdateStatus(status).key;
  if (key === 'pending') return 0;
  if (key === 'processing') return 1;
  return 2;
}

function ThreeStageProgress({ status }: { status: OrderStatus }) {
  const currentIdx = getThreeStageIndex(status);
  return (
    <div className="grid grid-cols-3 gap-2">
      {THREE_STAGE_STEPS.map((stage, idx) => {
        const isCompleted = idx < currentIdx;
        const isCurrent = idx === currentIdx;
        return (
          <div key={stage.key} className="space-y-1.5">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                isCurrent
                  ? 'bg-sky-600 dark:bg-sky-400'
                  : isCompleted
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
            <p
              className={`text-[11px] leading-tight ${
                isCurrent
                  ? 'font-semibold text-[#0F2547] dark:text-white'
                  : isCompleted
                  ? 'font-medium text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {stage.shortLabel}
            </p>
          </div>
        );
      })}
    </div>
  );
}

interface PublicOrderDetailModalProps {
  item: DisplayPublicUpdateItem | null;
  onClose: () => void;
  onJumpToTrack: () => void;
}

export function PublicOrderDetailModal({
  item,
  onClose,
  onJumpToTrack,
}: PublicOrderDetailModalProps) {
  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const updateMeta = getPublicUpdateStatus(item.status);
  const stepMeta = getStatusMeta(item.status);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-order-detail-title"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LaundryStepIllustration
              status={item.status}
              className="w-11 h-11 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="public-order-detail-title"
                  className="text-base font-bold text-[#0F2547] dark:text-white"
                >
                  {item.customerDisplayName ? (
                    <>
                      <span>{item.customerDisplayName}</span>{' '}
                      <span className="text-slate-400 font-normal">-</span>{' '}
                      <span className="font-mono text-sky-700 dark:text-sky-300">
                        ({item.orderNumber})
                      </span>
                    </>
                  ) : (
                    <span className="font-mono">{item.orderNumber}</span>
                  )}
                </h3>
                {item.isSample && (
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Presentation Sample
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Order Status Details
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Status Summary */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {updateMeta.fullLabel}
              </span>
              <span
                className={`px-2.5 py-0.5 text-xs font-semibold rounded-md border whitespace-nowrap ${updateMeta.badgeClass}`}
              >
                {updateMeta.shortLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.customerDisplayName ? (
                <>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.customerDisplayName}
                  </span>{' '}
                  -{' '}
                  <span className="font-mono font-semibold text-[#0F2547] dark:text-sky-300">
                    ({item.orderNumber})
                  </span>{' '}
                  {updateMeta.message}.
                </>
              ) : (
                <>
                  Order{' '}
                  <span className="font-mono font-semibold text-[#0F2547] dark:text-sky-300">
                    {item.orderNumber}
                  </span>{' '}
                  {updateMeta.message}.
                </>
              )}
            </p>
            <div className="pt-1">
              <ThreeStageProgress status={item.status} />
            </div>
          </div>

          {/* Order Info Grid (Zero PII) */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">Service</p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {item.serviceName}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">Weight / Quantity</p>
              <p className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {item.weightKg} kg
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Est. Completion
              </p>
              <p className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatDateTimeId(item.estimatedCompletion)}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-slate-500 dark:text-slate-400">
                Last Updated
              </p>
              <p className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatDateTimeId(item.updatedAt)}
              </p>
            </div>
          </div>

          {/* 6-Step Mini Workflow Indicator */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Current Laundry Stage
              </span>
              <span className="font-mono text-sky-700 dark:text-sky-400 font-medium">
                {stepMeta.stepNumber}/6 · {stepMeta.label}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {WORKFLOW_STEPS.map((step) => {
                const done = step.stepNumber <= stepMeta.stepNumber;
                const current = step.status === item.status;
                return (
                  <div key={step.status} className="space-y-1 text-center">
                    <div
                      className={`h-2 rounded-full ${
                        current
                          ? 'bg-sky-600 dark:bg-sky-400'
                          : done
                          ? 'bg-emerald-500 dark:bg-emerald-400'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                    <span
                      className={`block text-[10px] truncate ${
                        current
                          ? 'font-semibold text-[#0F2547] dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {step.stepNumber}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {stepMeta.description}
            </p>
          </div>

          {/* Privacy Note */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-800/60 text-xs text-sky-900 dark:text-sky-200">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
            <p className="leading-relaxed">
              For privacy, full names, phone numbers, addresses, and payment
              details are hidden on the public board. Use your QR receipt code
              to view full order details.
            </p>
          </div>

          {item.isSample && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 text-center">
              This is sample presentation data to illustrate each status stage.
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onJumpToTrack();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            Track Full Details with Receipt Code
          </button>
        </div>
      </div>
    </div>
  );
}

interface AdminOrderDetailModalProps {
  order: DisplayAdminOrder | null;
  onClose: () => void;
  onEdit: (order: Order) => void;
  onOpenReceipt: (order: Order) => void;
}

export function AdminOrderDetailModal({
  order,
  onClose,
  onEdit,
  onOpenReceipt,
}: AdminOrderDetailModalProps) {
  useEffect(() => {
    if (!order) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  if (!order) return null;

  const updateMeta = getPublicUpdateStatus(order.status);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-order-detail-title"
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LaundryStepIllustration
              status={order.status}
              className="w-11 h-11 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="admin-order-detail-title"
                  className="text-base font-bold font-mono text-[#0F2547] dark:text-white"
                >
                  {order.orderNumber}
                </h3>
                {order.isSample && (
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Presentation Sample
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <QrCode className="w-3 h-3" />
                {order.trackingToken}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Status Summary */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={order.status} />
                <span
                  title={updateMeta.fullLabel}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap ${updateMeta.badgeClass}`}
                >
                  {updateMeta.shortLabel}
                </span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Updated: {formatDateTimeId(order.updatedAt || order.createdAt)}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Order{' '}
              <span className="font-mono font-semibold text-[#0F2547] dark:text-sky-300">
                {order.orderNumber}
              </span>{' '}
              {updateMeta.message}.
            </p>
            <ThreeStageProgress status={order.status} />
          </div>

          {/* Customer & Order Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                Customer Information
              </p>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {order.customerName}
                </p>
                <p className="text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" />
                  {order.customerPhone}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                Service Details
              </p>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {order.serviceName}
                </p>
                <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {order.weightKg} kg · Est. {formatDateTimeId(order.estimatedCompletion)}
                </p>
              </div>
            </div>
          </div>

          {/* Items & Notes */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Laundry Items
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
              {order.items && order.items.length > 0 ? (
                order.items.map((it, idx) => (
                  <span key={`${it.name}-${idx}`} className="font-mono">
                    {it.name} ({it.qty} {it.unit})
                  </span>
                ))
              ) : (
                <span>{order.itemsSummary}</span>
              )}
            </div>
            {order.notes && (
              <p className="text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                Notes: {order.notes}
              </p>
            )}
          </div>

          {/* Payment Summary */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <p className="text-slate-500 dark:text-slate-400">Total Price</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatRupiah(order.totalPrice)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <p className="text-slate-500 dark:text-slate-400">Amount Paid</p>
              <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatRupiah(order.paidAmount)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <p className="text-slate-500 dark:text-slate-400">
                {order.remainingBalance > 0 ? 'Remaining Balance' : 'Payment'}
              </p>
              {order.remainingBalance > 0 ? (
                <p className="text-sm font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-0.5">
                  {formatRupiah(order.remainingBalance)}
                </p>
              ) : (
                <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  PAID
                </p>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-2">
            Payment method:{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {formatPaymentMethodLabel(order.paymentMethod)}
            </span>
          </p>

          {/* Status History */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Status History
            </p>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {(order.statusHistory || []).map((entry, idx) => (
                <div
                  key={`${entry.status}-${idx}`}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {entry.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Staff: {entry.workerName}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {formatDateTimeId(entry.timestampIso)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {order.isSample && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 text-center">
              This is a display sample. Click &ldquo;Load Status Samples&rdquo; to
              save samples to Firestore.
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
          {!order.isSample && (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReceipt(order);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors"
              >
                <Receipt className="w-3.5 h-3.5" />
                Receipt & QR
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(order);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Order
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
