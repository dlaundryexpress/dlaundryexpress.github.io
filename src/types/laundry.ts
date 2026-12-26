import { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'received'
  | 'washing'
  | 'drying'
  | 'ironing'
  | 'ready'
  | 'completed';

export type StaffRole = 'admin' | 'worker';
export type ServiceCategory = 'kiloan' | 'satuan' | 'express' | 'khusus';
export type ServiceUnit = 'kg' | 'pcs' | 'm2';
export type PaymentMethod = 'Tunai' | 'Transfer' | 'QRIS' | 'Belum Bayar';
export type WorkerShift = 'Pagi' | 'Siang' | 'Malam';

export interface OrderItem {
  name: string;
  qty: number;
  unit: string;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  label: string;
  timestampIso: string;
  workerId: string;
  workerName: string;
}

export interface PublicStatusHistoryEntry {
  status: OrderStatus;
  label: string;
  timestampIso: string;
  workerName: string;
}

export interface StaffAccount {
  uid: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  phone?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AccessRequest {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  requestedRole: StaffRole;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  notes?: string;
  totalOrders: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface LaundryService {
  id: string;
  name: string;
  category: ServiceCategory;
  unit: ServiceUnit;
  pricePerUnit: number;
  estimatedHours: number;
  description?: string;
  active: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface WorkerProfile {
  id: string;
  name: string;
  phone: string;
  shift: WorkerShift;
  station?: string;
  active: boolean;
  linkedUid?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Order {
  id: string;
  orderNumber: string;
  trackingToken: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  itemsSummary: string;
  weightKg: number;
  serviceId: string;
  serviceName: string;
  totalPrice: number;
  paidAmount: number;
  remainingBalance: number;
  paymentMethod: PaymentMethod;
  estimatedCompletion: string;
  notes?: string;
  status: OrderStatus;
  statusHistory: StatusHistoryEntry[];
  lastWorkerId?: string;
  lastWorkerName?: string;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PublicTracking {
  trackingToken: string;
  orderNumber: string;
  serviceName: string;
  weightKg: number;
  itemsSummary: string;
  status: OrderStatus;
  estimatedCompletion: string;
  totalPrice: number;
  paidAmount: number;
  remainingBalance: number;
  statusHistory: PublicStatusHistoryEntry[];
  updatedAt?: Timestamp | string;
}

export interface PublicFeedItem {
  orderId: string;
  orderNumber: string;
  customerDisplayName?: string;
  serviceName: string;
  weightKg: number;
  status: OrderStatus;
  estimatedCompletion: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export function getPublicDisplayName(fullName?: string): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const firstWord = cleaned.split(' ')[0] || cleaned;
  return firstWord.slice(0, 40);
}

export interface WorkflowStepMeta {
  status: OrderStatus;
  stepNumber: number;
  label: string;
  actionLabel: string;
  description: string;
  badgeClass: string;
}

export const WORKFLOW_STEPS: WorkflowStepMeta[] = [
  {
    status: 'received',
    stepNumber: 1,
    label: 'Order Received',
    actionLabel: 'Receive Order',
    description: 'Laundry has been weighed, logged, and queued for washing.',
    badgeClass:
      'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
  },
  {
    status: 'washing',
    stepNumber: 2,
    label: 'Washing',
    actionLabel: 'Start Washing',
    description: 'Clothes are currently being washed according to fabric type.',
    badgeClass:
      'bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-800',
  },
  {
    status: 'drying',
    stepNumber: 3,
    label: 'Drying',
    actionLabel: 'Move to Drying',
    description: 'Laundry is going through hygienic drying.',
    badgeClass:
      'bg-indigo-50 text-indigo-900 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-200 dark:border-indigo-800',
  },
  {
    status: 'ironing',
    stepNumber: 4,
    label: 'Ironing',
    actionLabel: 'Move to Iron & Fold',
    description: 'Clothes are steam-ironed, scented, folded, and packed neatly.',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
  },
  {
    status: 'ready',
    stepNumber: 5,
    label: 'Ready for Pickup',
    actionLabel: 'Mark Ready for Pickup',
    description: 'Laundry is freshly packed and ready to pick up at the counter.',
    badgeClass:
      'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
  },
  {
    status: 'completed',
    stepNumber: 6,
    label: 'Completed',
    actionLabel: 'Complete Order',
    description: 'Order has been handed over to the customer.',
    badgeClass:
      'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
  },
];

export const NEXT_STATUS_MAP: Record<OrderStatus, OrderStatus | null> = {
  received: 'washing',
  washing: 'drying',
  drying: 'ironing',
  ironing: 'ready',
  ready: 'completed',
  completed: null,
};

export function getStatusMeta(status: OrderStatus): WorkflowStepMeta {
  return WORKFLOW_STEPS.find((s) => s.status === status) ?? WORKFLOW_STEPS[0];
}

export function getNextStatusMeta(status: OrderStatus): WorkflowStepMeta | null {
  const next = NEXT_STATUS_MAP[status];
  if (!next) return null;
  return getStatusMeta(next);
}

export type PublicUpdateStatusKey = 'pending' | 'processing' | 'ready';

export interface PublicUpdateStatusMeta {
  key: PublicUpdateStatusKey;
  shortLabel: string;
  fullLabel: string;
  message: string;
  badgeClass: string;
}

export const PUBLIC_UPDATE_STATUS_FILTERS: Array<{
  key: 'all' | PublicUpdateStatusKey;
  shortLabel: string;
  fullLabel: string;
}> = [
  { key: 'all', shortLabel: 'All', fullLabel: 'All Orders' },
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

export function getPublicUpdateStatus(
  status: OrderStatus
): PublicUpdateStatusMeta {
  if (status === 'received') {
    return {
      key: 'pending',
      shortLabel: 'Not Started',
      fullLabel: 'Order Not Started Yet',
      message: 'is queued and waiting to enter washing',
      badgeClass:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    };
  }
  if (status === 'washing' || status === 'drying' || status === 'ironing') {
    const stageMessage =
      status === 'washing'
        ? 'has entered the washing stage'
        : status === 'drying'
        ? 'is currently in the drying stage'
        : 'is currently being ironed and folded';
    return {
      key: 'processing',
      shortLabel: 'In Progress',
      fullLabel: 'Order In Progress',
      message: stageMessage,
      badgeClass:
        'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
    };
  }
  return {
    key: 'ready',
    shortLabel: 'Ready',
    fullLabel: 'Order Ready for Pickup',
    message:
      status === 'completed'
        ? 'has been completed and picked up'
        : 'is ready for pickup at the counter',
    badgeClass:
      'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
  };
}

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'Tunai':
      return 'Cash';
    case 'Transfer':
      return 'Bank Transfer';
    case 'QRIS':
      return 'QRIS';
    case 'Belum Bayar':
      return 'Unpaid';
    default:
      return method;
  }
}

export function formatShiftLabel(shift: WorkerShift): string {
  switch (shift) {
    case 'Pagi':
      return 'Morning';
    case 'Siang':
      return 'Afternoon';
    case 'Malam':
      return 'Night';
    default:
      return shift;
  }
}

export function formatCategoryLabel(category: ServiceCategory): string {
  switch (category) {
    case 'kiloan':
      return 'By Weight';
    case 'satuan':
      return 'Per Piece';
    case 'express':
      return 'Express';
    case 'khusus':
      return 'Special Care';
    default:
      return category;
  }
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ORDER_NUMBER_PATTERN: /^[A-Z0-9\-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_NAME_LENGTH: 100,
  MAX_PHONE_LENGTH: 30,
  MAX_ADDRESS_LENGTH: 250,
  MAX_NOTES_LENGTH: 300,
  MAX_SUMMARY_LENGTH: 300,
  MAX_ITEMS: 30,
  MAX_HISTORY: 15,
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDateTimeId(value?: string | Timestamp | null): string {
  if (!value) return '-';
  let date: Date;
  if (typeof value === 'string') {
    date = new Date(value);
  } else if (typeof (value as Timestamp).toDate === 'function') {
    date = (value as Timestamp).toDate();
  } else {
    return '-';
  }
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function extractTrackingTokenFromScan(rawScan: string): string {
  const trimmed = rawScan.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const trackParam = url.searchParams.get('track');
      if (trackParam) return trackParam.trim().toUpperCase();
    }
  } catch {
    // Fallback to raw code parsing
  }
  if (trimmed.includes('track=')) {
    const part = trimmed.split('track=')[1]?.split('&')[0];
    if (part) return part.trim().toUpperCase();
  }
  return trimmed.toUpperCase();
}
