import {
  CheckCircle2,
  ClipboardCheck,
  Flame,
  PackageCheck,
  Waves,
  Wind,
} from 'lucide-react';
import { getStatusMeta, OrderStatus } from '../types/laundry';

const STATUS_ICONS: Record<OrderStatus, typeof ClipboardCheck> = {
  received: ClipboardCheck,
  washing: Waves,
  drying: Wind,
  ironing: Flame,
  ready: PackageCheck,
  completed: CheckCircle2,
};

export function StatusBadge({
  status,
  compact = false,
}: {
  status: OrderStatus;
  compact?: boolean;
}) {
  const meta = getStatusMeta(status);
  const Icon = STATUS_ICONS[status] || ClipboardCheck;

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-md font-medium whitespace-nowrap shrink-0 ${meta.badgeClass} ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
