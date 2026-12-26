import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  QrCode,
  Search,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { advanceOrderStatus } from '../lib/laundryService';
import {
  extractTrackingTokenFromScan,
  formatDateTimeId,
  getNextStatusMeta,
  getStatusMeta,
  Order,
  OrderStatus,
  WORKFLOW_STEPS,
} from '../types/laundry';
import {
  LAUNDRY_IMAGES,
  LaundryBrandMark,
  LaundryBubblesAccent,
  LaundryImageFrame,
  LaundryStepIllustration,
} from './LaundryDecor';
import { QrScannerModal } from './QrScannerModal';
import { StatusBadge } from './StatusBadge';
import { ThemeToggle } from './ThemeToggle';

interface WorkerDashboardProps {
  onSwitchToAdmin?: () => void;
}

type WorkerTab = 'queue' | 'history';

export function WorkerDashboard({ onSwitchToAdmin }: WorkerDashboardProps) {
  const { user, staffProfile, authReady, logout } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkerTab>('queue');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const workerName =
    staffProfile?.name || user?.displayName || user?.email || 'Staff';

  useEffect(() => {
    if (!authReady || !user) return;
    setLoading(true);
    const q = query(
      collection(db, 'orders'),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Order);
        setOrders(list);
        setLoading(false);
        setSelectedOrder((prev) =>
          prev ? list.find((item) => item.id === prev.id) || null : null
        );
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );
    return unsubscribe;
  }, [authReady, user]);

  const activeQueue = useMemo(
    () => orders.filter((o) => o.status !== 'completed'),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed'),
    [orders]
  );

  const displayedOrders = useMemo(() => {
    const source = activeTab === 'queue' ? activeQueue : completedOrders;
    const term = searchTerm.trim().toLowerCase();
    return source.filter((o) => {
      if (activeTab === 'queue' && statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        o.orderNumber.toLowerCase().includes(term) ||
        o.trackingToken.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.serviceName.toLowerCase().includes(term)
      );
    });
  }, [activeTab, activeQueue, completedOrders, statusFilter, searchTerm]);

  const handleAdvanceStatus = async (order: Order) => {
    const nextMeta = getNextStatusMeta(order.status);
    if (!nextMeta) {
      setFeedback({
        type: 'error',
        text: 'This order is already completed and cannot be changed further.',
      });
      return;
    }

    setAdvancingId(order.id);
    setFeedback(null);
    try {
      await advanceOrderStatus(order, workerName);
      setFeedback({
        type: 'success',
        text: `${order.orderNumber} was updated to "${nextMeta.label}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to update order status.',
      });
    } finally {
      setAdvancingId(null);
    }
  };

  const handleQrDetected = (rawCode: string) => {
    setScannerOpen(false);
    const code = extractTrackingTokenFromScan(rawCode);
    const found = orders.find(
      (o) =>
        o.trackingToken.toUpperCase() === code ||
        o.orderNumber.toUpperCase() === code ||
        o.id.toUpperCase() === code
    );
    if (found) {
      setSelectedOrder(found);
      setFeedback({
        type: 'success',
        text: `Order ${found.orderNumber} found. Ready to update.`,
      });
    } else {
      setSearchTerm(code);
      setFeedback({
        type: 'error',
        text: `Code "${code}" was not found in the active queue.`,
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24 lg:pb-10 transition-colors">
      {/* Polished Sticky Mobile/Desktop App Bar */}
      <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-[#0F2547] via-[#132F5C] to-[#0F2547] dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 text-white border-b border-white/10 dark:border-slate-800 shadow-[0_2px_16px_-6px_rgba(15,37,71,0.35)]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LaundryBrandMark className="w-9 h-9 shrink-0" />
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-display font-bold text-base tracking-tight whitespace-nowrap shrink-0">
                D Laundry Express
              </span>
              <span className="hidden sm:inline text-xs text-sky-200/90 whitespace-nowrap truncate">
                Worker Mode · {workerName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle variant="navy" compact />
            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={onSwitchToAdmin}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-sky-500 text-white rounded-xl hover:bg-sky-400 shadow-sm transition-all whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => logout()}
              aria-label="Sign out"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-100 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Friendly Greeting & Quick Scan Strip */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden">
          <LaundryBubblesAccent className="w-36 h-24 absolute -top-2 -right-2 opacity-60" />
          <div className="relative flex items-start gap-3.5">
            <LaundryBrandMark className="w-11 h-11 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                Hi {workerName}, ready to keep today&apos;s laundry moving!
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F2547] dark:text-white mt-0.5">
                Worker Queue
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Scan the QR code on a receipt or select an order to advance its stage in one tap.
              </p>
            </div>
          </div>

          <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search order no. / customer..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4" />
              Scan Order QR
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-medium underline shrink-0"
            >
              Close
            </button>
          </div>
        )}

        {/* Scanned / Focused Order Spotlight */}
        {selectedOrder && (
          <section className="bg-white dark:bg-slate-900 border-2 border-sky-500 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                  Selected Order from Scan
                </p>
                <h2 className="text-lg font-bold text-[#0F2547] dark:text-white mt-0.5 font-mono">
                  {selectedOrder.orderNumber}
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                  {selectedOrder.customerName} · {selectedOrder.serviceName} (
                  <span className="font-mono tabular-nums">
                    {selectedOrder.weightKg} kg
                  </span>
                  )
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedOrder.status} />
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white px-2 py-1"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
              Items: {selectedOrder.itemsSummary}
              {selectedOrder.notes ? ` · Notes: ${selectedOrder.notes}` : ''}
            </div>

            {(() => {
              const nextMeta = getNextStatusMeta(selectedOrder.status);
              if (!nextMeta) {
                return (
                  <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3">
                    <CheckCircle2 className="w-4 h-4" />
                    This order has reached the final stage (Completed).
                  </div>
                );
              }
              return (
                <button
                  type="button"
                  disabled={advancingId === selectedOrder.id}
                  onClick={() => handleAdvanceStatus(selectedOrder)}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 active:scale-[0.99] transition-all"
                >
                  <span>
                    {advancingId === selectedOrder.id
                      ? 'Updating Status...'
                      : `Next Stage: ${nextMeta.label}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              );
            })()}
          </section>
        )}

        {/* Desktop Tabs + Stage Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="hidden lg:flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'queue'
                  ? 'bg-white dark:bg-slate-900 text-[#0F2547] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Active Queue ({activeQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-slate-900 text-[#0F2547] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Completed History ({completedOrders.length})
            </button>
          </div>

          {activeTab === 'queue' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === 'all'
                    ? 'bg-[#0F2547] dark:bg-sky-600 text-white border-[#0F2547] dark:border-sky-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                All ({activeQueue.length})
              </button>
              {WORKFLOW_STEPS.filter((s) => s.status !== 'completed').map((step) => {
                const count = activeQueue.filter(
                  (o) => o.status === step.status
                ).length;
                return (
                  <button
                    key={step.status}
                    type="button"
                    onClick={() => setStatusFilter(step.status)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === step.status
                        ? 'bg-[#0F2547] dark:bg-sky-600 text-white border-[#0F2547] dark:border-sky-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {step.label} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Order Cards Grid (1 col mobile, 2-3 cols desktop) */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 h-52 animate-pulse"
              />
            ))}
          </div>
        ) : displayedOrders.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-4">
            <div className="w-36 h-36 mx-auto rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
              <LaundryImageFrame
                src={LAUNDRY_IMAGES.basket}
                alt="Neat basket of clean laundry"
                className="w-full h-full"
              />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900 dark:text-white">
                {activeTab === 'queue'
                  ? 'Queue Is All Clear!'
                  : 'No Completed Orders Yet'}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {activeTab === 'queue'
                  ? 'All laundry in this filter has been processed or no new orders have arrived.'
                  : 'Orders marked as Completed will appear here.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedOrders.map((order) => {
              const currentMeta = getStatusMeta(order.status);
              const nextMeta = getNextStatusMeta(order.status);
              const isAdvancing = advancingId === order.id;

              return (
                <article
                  key={order.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-sky-300 dark:hover:border-sky-700 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <LaundryStepIllustration
                          status={order.status}
                          className="w-10 h-10 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-slate-800 dark:text-sky-300 truncate">
                            {order.orderNumber}
                          </p>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
                            {order.customerName}
                          </h3>
                        </div>
                      </div>
                      <StatusBadge status={order.status} compact />
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {order.serviceName} ·{' '}
                        <span className="font-mono tabular-nums">
                          {order.weightKg} kg
                        </span>
                      </p>
                      <p className="line-clamp-2 text-slate-500 dark:text-slate-400">
                        {order.itemsSummary}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Est. completion: {formatDateTimeId(order.estimatedCompletion)}
                      </p>
                      {order.notes && (
                        <p className="text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg px-2.5 py-1.5 mt-1">
                          Notes: {order.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Step {currentMeta.stepNumber} of {WORKFLOW_STEPS.length}
                      </span>
                      {order.lastWorkerName && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                          <UserCheck className="w-3 h-3 shrink-0" />
                          {order.lastWorkerName}
                        </span>
                      )}
                    </div>

                    {nextMeta ? (
                      <button
                        type="button"
                        disabled={isAdvancing}
                        onClick={() => handleAdvanceStatus(order)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 active:scale-[0.98] transition-all"
                      >
                        <span>
                          {isAdvancing
                            ? 'Saving...'
                            : `${nextMeta.actionLabel}`}
                        </span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    ) : (
                      <div className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Order Completed
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (hidden on lg+) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 shadow-[0_-4px_20px_-6px_rgba(15,37,71,0.12)]">
        <div className="grid grid-cols-3 h-16 items-center px-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] rounded-xl transition-colors ${
              activeTab === 'queue'
                ? 'text-[#0F2547] dark:text-sky-400 font-semibold bg-sky-50/80 dark:bg-sky-950/60'
                : 'text-slate-500 dark:text-slate-400 font-medium'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span>Queue ({activeQueue.length})</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-[46px] px-4 py-1.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#0F2547] to-[#1A3B70] dark:from-sky-600 dark:to-sky-500 rounded-xl shadow-sm active:scale-[0.97] transition-all"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>Scan QR</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] rounded-xl transition-colors ${
              activeTab === 'history'
                ? 'text-[#0F2547] dark:text-sky-400 font-semibold bg-sky-50/80 dark:bg-sky-950/60'
                : 'text-slate-500 dark:text-slate-400 font-medium'
            }`}
          >
            <History className="w-5 h-5" />
            <span>History</span>
          </button>
        </div>
      </nav>

      <QrScannerModal
        open={scannerOpen}
        title="Scan Laundry QR Code"
        subtitle="Scan the QR code on a receipt or laundry tag to open the order."
        onClose={() => setScannerOpen(false)}
        onDetected={handleQrDetected}
      />
    </div>
  );
}
