import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  LogIn,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  extractTrackingTokenFromScan,
  formatDateTimeId,
  formatRupiah,
  getPublicUpdateStatus,
  PUBLIC_UPDATE_STATUS_FILTERS,
  PublicFeedItem,
  PublicTracking,
  PublicUpdateStatusKey,
  WORKFLOW_STEPS,
} from '../types/laundry';
import {
  ClotheslineMotif,
  LAUNDRY_IMAGES,
  LaundryBrandMark,
  LaundryBubblesAccent,
  LaundryImageFrame,
  LaundryStepIllustration,
} from './LaundryDecor';
import { QrScannerModal } from './QrScannerModal';
import { StatusBadge } from './StatusBadge';
import { ThemeToggle } from './ThemeToggle';
import {
  DisplayPublicUpdateItem,
  PublicOrderDetailModal,
} from './UpdateOrderDetailModal';

interface CustomerTrackingViewProps {
  initialToken?: string;
  onBackHome?: () => void;
  onOpenStaffLogin?: () => void;
}

function getTimeMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'string') {
    const ms = new Date(val).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().getTime();
  }
  return 0;
}

export function CustomerTrackingView({
  initialToken = '',
  onBackHome,
  onOpenStaffLogin,
}: CustomerTrackingViewProps) {
  const [inputCode, setInputCode] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(
    extractTrackingTokenFromScan(initialToken)
  );
  const [trackingData, setTrackingData] = useState<PublicTracking | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [publicFeed, setPublicFeed] = useState<PublicFeedItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [updateFilter, setUpdateFilter] = useState<'all' | PublicUpdateStatusKey>('all');
  const [selectedUpdate, setSelectedUpdate] =
    useState<DisplayPublicUpdateItem | null>(null);
  const trackInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const clean = extractTrackingTokenFromScan(initialToken);
    if (clean) {
      setInputCode(clean);
      setActiveToken(clean);
    }
  }, [initialToken]);

  useEffect(() => {
    setFeedLoading(true);
    setFeedError(null);

    const feedQuery = query(
      collection(db, 'publicFeed'),
      where('updatedAt', '>=', Timestamp.fromDate(new Date('2020-01-01'))),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      feedQuery,
      (snap) => {
        setPublicFeed(snap.docs.map((d) => d.data() as PublicFeedItem));
        setFeedLoading(false);
      },
      (err) => {
        setFeedLoading(false);
        setFeedError(
          `Failed to load order updates: ${err.message || 'Please reload the page.'}`
        );
      }
    );

    return unsubscribe;
  }, []);

  const sortedUpdates = useMemo(() => {
    return [...publicFeed].sort(
      (a, b) => getTimeMs(b.updatedAt) - getTimeMs(a.updatedAt)
    );
  }, [publicFeed]);

  const updateCounts = useMemo(() => {
    const counts: Record<'all' | PublicUpdateStatusKey, number> = {
      all: sortedUpdates.length,
      pending: 0,
      processing: 0,
      ready: 0,
    };
    for (const item of sortedUpdates) {
      const meta = getPublicUpdateStatus(item.status);
      counts[meta.key] += 1;
    }
    return counts;
  }, [sortedUpdates]);

  const filteredUpdates = useMemo(() => {
    const list =
      updateFilter === 'all'
        ? sortedUpdates
        : sortedUpdates.filter(
            (item) => getPublicUpdateStatus(item.status).key === updateFilter
          );
    return list.slice(0, 10);
  }, [sortedUpdates, updateFilter]);

  useEffect(() => {
    if (!activeToken) {
      setTrackingData(null);
      setNotFound(false);
      return;
    }

    if (!/^[a-zA-Z0-9_\-]{8,32}$/.test(activeToken)) {
      setTrackingData(null);
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setErrorMsg(null);

    const ref = doc(db, 'publicTracking', activeToken);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        setLoading(false);
        if (snap.exists()) {
          setTrackingData(snap.data() as PublicTracking);
          setNotFound(false);
        } else {
          setTrackingData(null);
          setNotFound(true);
        }
      },
      (err) => {
        setLoading(false);
        setErrorMsg(
          `Failed to load tracking status: ${err.message || 'Please try again later.'}`
        );
      }
    );

    return unsubscribe;
  }, [activeToken]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractTrackingTokenFromScan(inputCode);
    setActiveToken(token);
    if (token) {
      const nextUrl = `${window.location.pathname}?track=${encodeURIComponent(token)}`;
      window.history.replaceState({}, '', nextUrl);
    }
  };

  const handleQrDetected = (code: string) => {
    setScannerOpen(false);
    setInputCode(code);
    setActiveToken(code);
    const nextUrl = `${window.location.pathname}?track=${encodeURIComponent(code)}`;
    window.history.replaceState({}, '', nextUrl);
  };

  const currentStepIndex = trackingData
    ? WORKFLOW_STEPS.findIndex((s) => s.status === trackingData.status)
    : -1;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors">
      {/* Polished Sticky Frosted Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 shadow-[0_2px_16px_-6px_rgba(15,37,71,0.1)] dark:shadow-[0_2px_16px_-6px_rgba(0,0,0,0.45)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 lg:gap-8">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2.5 text-left group whitespace-nowrap shrink-0"
          >
            <LaundryBrandMark className="w-9 h-9 shrink-0 group-hover:scale-105 transition-transform duration-200" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F2547] dark:text-white">
              D Laundry Express
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#lacak"
              className="relative py-1.5 hover:text-[#0F2547] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-sky-500 after:rounded-full after:transition-all after:duration-200"
            >
              Track Order
            </a>
            <a
              href="#papan-update"
              className="relative py-1.5 hover:text-[#0F2547] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-sky-500 after:rounded-full after:transition-all after:duration-200"
            >
              Order Updates
            </a>
            <a
              href="#tahapan"
              className="relative py-1.5 hover:text-[#0F2547] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 hover:after:w-full after:bg-sky-500 after:rounded-full after:transition-all after:duration-200"
            >
              Process Flow
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            {onOpenStaffLogin && (
              <button
                type="button"
                onClick={onOpenStaffLogin}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#0F2547] to-[#1A3B70] dark:from-sky-600 dark:to-sky-500 rounded-xl shadow-sm hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Admin Sign In</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open navigation menu'}
              className="md:hidden min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              {mobileNavOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav className="md:hidden border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 py-3 flex flex-col gap-1">
            {[
              { href: '#lacak', label: 'Track Order' },
              { href: '#papan-update', label: 'Order Updates' },
              { href: '#tahapan', label: 'Process Flow' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 hover:text-[#0F2547] dark:hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Friendly 2-Column Hero Search & QR Entry */}
        <section
          id="lacak"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
            <LaundryBubblesAccent className="w-44 h-28 absolute -top-2 -right-3 opacity-80" />

            <div className="relative space-y-4">
              <div className="flex items-center gap-3">
                <LaundryBrandMark className="w-11 h-11 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                    Welcome to D Laundry Express
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Clean, fresh laundry tracked live with zero hassle
                  </p>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2547] dark:text-white tracking-tight text-balance">
                Track Your Laundry Progress in Real Time
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Enter the tracking code from your receipt (example:{' '}
                <span className="font-mono font-medium text-slate-800 dark:text-sky-300">
                  DLX-8F3A9C2E
                </span>
                ) or point your camera to scan the QR code.
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="relative mt-6 space-y-3"
            >
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={trackInputRef}
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="Enter tracking code (e.g. DLX-XXXXXXXX)"
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
                >
                  Track My Order
                </button>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors whitespace-nowrap shrink-0"
                >
                  <QrCode className="w-4 h-4" />
                  Scan Receipt QR
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 min-h-[240px] lg:min-h-full border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800">
            <LaundryImageFrame
              src={LAUNDRY_IMAGES.care}
              alt="D Laundry Express staff steam-ironing a crisp shirt"
              caption="Neat Care & Fresh Scent"
              subcaption="Every garment is inspected for cleanliness before pickup."
              className="w-full h-full min-h-[240px]"
            />
          </div>
        </section>

        {/* Loading State */}
        {loading && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 animate-pulse">
            <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
            <div className="h-4 bg-slate-100 dark:bg-slate-800/70 rounded w-1/2" />
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
              <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
            </div>
          </div>
        )}

        {/* Error State */}
        {errorMsg && (
          <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-2xl p-5 text-sm text-rose-800 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Not Found State */}
        {!loading && notFound && activeToken && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              Tracking Code Not Found
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              No order matching code{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-sky-300">
                {activeToken}
              </span>{' '}
              was found. Please double-check the code on your receipt or contact
              D Laundry Express staff.
            </p>
          </div>
        )}

        {/* Live Tracking Result (Zero PII) */}
        {!loading && trackingData && (
          <div className="space-y-6">
            {/* Summary Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {trackingData.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{trackingData.trackingToken}</span>
                  </div>
                  <h2 className="text-xl font-bold text-[#0F2547] dark:text-white mt-1">
                    {trackingData.serviceName}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {trackingData.itemsSummary} ·{' '}
                    <span className="font-mono tabular-nums font-medium">
                      {trackingData.weightKg} kg
                    </span>
                  </p>
                </div>
                <StatusBadge status={trackingData.status} />
              </div>

              {/* Key Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Est. Completion</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatDateTimeId(trackingData.estimatedCompletion)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <Wallet className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Total & Paid</span>
                  </div>
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatRupiah(trackingData.totalPrice)}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-0.5">
                    Paid: {formatRupiah(trackingData.paidAmount)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Remaining Balance</span>
                  </div>
                  <p
                    className={`text-sm font-bold font-mono tabular-nums ${
                      trackingData.remainingBalance > 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {trackingData.remainingBalance === 0
                      ? 'PAID'
                      : formatRupiah(trackingData.remainingBalance)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {trackingData.remainingBalance === 0
                      ? 'Paid in full'
                      : 'Can be settled upon pickup'}
                  </p>
                </div>
              </div>
            </div>

            {/* 6-Step Progress Timeline */}
            <div
              id="tahapan"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-semibold text-[#0F2547] dark:text-white">
                  Laundry Process Progress
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Updated automatically in real time
                </span>
              </div>

              <div className="space-y-4">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const historyEntry = trackingData.statusHistory.find(
                    (h) => h.status === step.status
                  );
                  const isDone = idx <= currentStepIndex;
                  const isCurrent = idx === currentStepIndex;

                  return (
                    <div
                      key={step.status}
                      className={`flex items-start gap-4 p-3.5 rounded-xl border transition-colors ${
                        isCurrent
                          ? 'bg-sky-50/70 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800'
                          : isDone
                          ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                          : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 opacity-65'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                          isDone
                            ? 'bg-[#0F2547] dark:bg-sky-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          step.stepNumber
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              isDone
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {step.stepNumber}. {step.label}
                          </p>
                          {historyEntry && (
                            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {formatDateTimeId(historyEntry.timestampIso)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                          {step.description}
                        </p>
                        {historyEntry?.workerName && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Handled by: {historyEntry.workerName}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Live Order Update Board (3 Concise Statuses, Zero PII) */}
        <ClotheslineMotif className="w-full h-8 opacity-75" />

        <section id="papan-update" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#0F2547] dark:text-white tracking-tight">
                Order Updates
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Follow the latest order updates without exposing private customer details.
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Live real-time updates
            </span>
          </div>

          {feedError && (
            <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl p-4 text-xs text-rose-800 dark:text-rose-200">
              {feedError}
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            {/* Interactive Filter Tabs */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto"
                role="tablist"
                aria-label="Filter order update status"
              >
                {PUBLIC_UPDATE_STATUS_FILTERS.map((tab) => {
                  const active = updateFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={tab.fullLabel}
                      onClick={() => setUpdateFilter(tab.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-[#0F2547] dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{tab.shortLabel}</span>
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active
                            ? 'text-sky-700 dark:text-sky-400 font-semibold'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {updateCounts[tab.key]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Showing {filteredUpdates.length} latest updates
              </span>
            </div>

            {/* Interactive Status Guide (3 Statuses) */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {[
                {
                  key: 'pending' as const,
                  badge: 'Not Started',
                  full: 'Order Not Started Yet',
                  example: 'The order has been logged and is waiting to enter washing.',
                  style:
                    'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
                },
                {
                  key: 'processing' as const,
                  badge: 'In Progress',
                  full: 'Order In Progress',
                  example:
                    'Your laundry is currently being washed, dried, or ironed.',
                  style:
                    'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
                },
                {
                  key: 'ready' as const,
                  badge: 'Ready',
                  full: 'Order Ready for Pickup',
                  example: 'Laundry is complete and ready for pickup at the counter.',
                  style:
                    'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
                },
              ].map((guide) => {
                const isActive = updateFilter === guide.key;
                return (
                  <button
                    key={guide.key}
                    type="button"
                    onClick={() =>
                      setUpdateFilter(isActive ? 'all' : guide.key)
                    }
                    className={`text-left p-3 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 border-sky-400 dark:border-sky-600 shadow-xs'
                        : 'bg-white/70 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/70 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {guide.full}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap shrink-0 ${guide.style}`}
                      >
                        {guide.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {guide.example}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live Update List */}
            {feedLoading ? (
              <div className="p-5 space-y-3 animate-pulse">
                <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                <div className="h-14 bg-slate-100 dark:bg-slate-800 rounded-xl" />
              </div>
            ) : filteredUpdates.length === 0 ? (
              <div className="p-10 text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  No order updates yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {updateFilter === 'all'
                    ? 'Order status updates will appear here automatically.'
                    : `No orders currently have status "${PUBLIC_UPDATE_STATUS_FILTERS.find((f) => f.key === updateFilter)?.fullLabel}".`}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUpdates.map((item) => {
                  const updateMeta = getPublicUpdateStatus(item.status);
                  return (
                    <button
                      key={item.orderId}
                      type="button"
                      onClick={() => setSelectedUpdate(item)}
                      className="w-full text-left px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sky-50/60 dark:hover:bg-slate-800/60 focus:outline-none focus-visible:bg-sky-50 dark:focus-visible:bg-slate-800 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <LaundryStepIllustration
                          status={item.status}
                          className="w-10 h-10 shrink-0 mt-0.5"
                        />
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug">
                            {item.customerDisplayName ? (
                              <>
                                <span className="font-semibold text-[#0F2547] dark:text-white group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                                  {item.customerDisplayName}
                                </span>{' '}
                                <span className="text-slate-400 dark:text-slate-500">
                                  -
                                </span>{' '}
                                <span className="font-mono text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300">
                                  ({item.orderNumber})
                                </span>{' '}
                                {updateMeta.message}.
                              </>
                            ) : (
                              <>
                                Order{' '}
                                <span className="font-mono font-semibold text-[#0F2547] dark:text-sky-300 group-hover:underline">
                                  {item.orderNumber}
                                </span>{' '}
                                {updateMeta.message}.
                              </>
                            )}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="truncate max-w-[240px]">
                              {item.serviceName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {item.weightKg} kg
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDateTimeId(item.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center self-start sm:self-center gap-2 shrink-0">
                        <span
                          title={updateMeta.fullLabel}
                          className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${updateMeta.badgeClass}`}
                        >
                          {updateMeta.shortLabel}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Empty Initial State before searching */}
        {!loading && !activeToken && (
          <section
            id="tahapan"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2 text-base font-bold text-[#0F2547] dark:text-white">
                <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2>6 Service Steps at D Laundry Express</h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                From drop-off basket until ready to take home
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.status}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-sky-300 dark:hover:border-sky-700 hover:-translate-y-0.5 transition-all flex items-start gap-3.5"
                >
                  <LaundryStepIllustration
                    status={step.status}
                    className="w-11 h-11 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-sky-700 dark:text-sky-400 font-semibold">
                      Step 0{step.stepNumber}
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {step.label}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>D Laundry Express — Laundry Management Information System</span>
          <span>Customer privacy is protected with unique tracking tokens.</span>
        </div>
      </footer>

      <QrScannerModal
        open={scannerOpen}
        title="Scan Laundry Receipt QR Code"
        subtitle="Point your camera at the QR code on your receipt to track your laundry."
        onClose={() => setScannerOpen(false)}
        onDetected={handleQrDetected}
      />

      <PublicOrderDetailModal
        item={selectedUpdate}
        onClose={() => setSelectedUpdate(null)}
        onJumpToTrack={() => {
          document.getElementById('lacak')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
          setTimeout(() => trackInputRef.current?.focus(), 350);
        }}
      />
    </div>
  );
}
