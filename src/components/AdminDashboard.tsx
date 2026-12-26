import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Check,
  ChevronRight,
  Database,
  Edit3,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  approveAccessRequest,
  createOrder,
  deleteOrder,
  rejectAccessRequest,
  removeCustomer,
  removeService,
  removeWorkerProfile,
  saveCustomer,
  saveService,
  saveWorkerProfile,
  seedInitialLaundryData,
  syncPublicFeedOrders,
  updateOrderAdmin,
  updateStaffAccount,
} from '../lib/laundryService';
import {
  AccessRequest,
  Customer,
  formatCategoryLabel,
  formatDateTimeId,
  formatRupiah,
  formatShiftLabel,
  getPublicUpdateStatus,
  LaundryService,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PUBLIC_UPDATE_STATUS_FILTERS,
  PublicUpdateStatusKey,
  ServiceCategory,
  ServiceUnit,
  StaffAccount,
  StaffRole,
  WORKFLOW_STEPS,
  WorkerProfile,
  WorkerShift,
} from '../types/laundry';
import {
  LAUNDRY_IMAGES,
  LaundryBrandMark,
  LaundryBubblesAccent,
  LaundryImageFrame,
  LaundryStepIllustration,
} from './LaundryDecor';
import { OrderFormModal } from './OrderFormModal';
import { ReceiptModal } from './ReceiptModal';
import { StatusBadge } from './StatusBadge';
import { ThemeToggle } from './ThemeToggle';
import {
  AdminOrderDetailModal,
  DisplayAdminOrder,
} from './UpdateOrderDetailModal';
import { WorkerDashboard } from './WorkerDashboard';

type AdminSection =
  | 'overview'
  | 'orders'
  | 'customers'
  | 'services'
  | 'workers';

export function AdminDashboard() {
  const { user, staffProfile, authReady, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [workerMode, setWorkerMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Firestore collections
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<LaundryService[]>([]);
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [staffList, setStaffList] = useState<StaffAccount[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [syncingFeed, setSyncingFeed] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Order filters & modals
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'all' | 'unpaid' | OrderStatus
  >('all');
  const [updateFilter, setUpdateFilter] = useState<'all' | PublicUpdateStatusKey>('all');
  const [selectedOrderDetail, setSelectedOrderDetail] =
    useState<DisplayAdminOrder | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Customer modal state
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custNotes, setCustNotes] = useState('');

  // Service modal state
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<LaundryService | null>(
    null
  );
  const [srvName, setSrvName] = useState('');
  const [srvCategory, setSrvCategory] = useState<ServiceCategory>('kiloan');
  const [srvUnit, setSrvUnit] = useState<ServiceUnit>('kg');
  const [srvPrice, setSrvPrice] = useState('8000');
  const [srvHours, setSrvHours] = useState('24');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvActive, setSrvActive] = useState(true);

  // Worker modal state
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<WorkerProfile | null>(null);
  const [wrkName, setWrkName] = useState('');
  const [wrkPhone, setWrkPhone] = useState('');
  const [wrkShift, setWrkShift] = useState<WorkerShift>('Pagi');
  const [wrkStation, setWrkStation] = useState('Wash & Iron');
  const [wrkActive, setWrkActive] = useState(true);

  const actorName =
    staffProfile?.name || user?.displayName || user?.email || 'Admin';

  useEffect(() => {
    if (!authReady || !user) return;
    setLoading(true);

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setOrders(snap.docs.map((d) => d.data() as Order));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubCustomers = onSnapshot(
      query(collection(db, 'customers'), orderBy('name', 'asc'), limit(150)),
      (snap) => setCustomers(snap.docs.map((d) => d.data() as Customer)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
    );

    const unsubServices = onSnapshot(
      query(collection(db, 'services'), orderBy('name', 'asc'), limit(100)),
      (snap) => setServices(snap.docs.map((d) => d.data() as LaundryService)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'services')
    );

    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), orderBy('name', 'asc'), limit(100)),
      (snap) => setWorkers(snap.docs.map((d) => d.data() as WorkerProfile)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'workers')
    );

    const unsubStaff = onSnapshot(
      query(collection(db, 'staff'), limit(100)),
      (snap) => setStaffList(snap.docs.map((d) => d.data() as StaffAccount)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'staff')
    );

    const unsubReqs = onSnapshot(
      query(collection(db, 'accessRequests'), limit(50)),
      (snap) =>
        setAccessRequests(snap.docs.map((d) => d.data() as AccessRequest)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'accessRequests')
    );

    return () => {
      unsubOrders();
      unsubCustomers();
      unsubServices();
      unsubWorkers();
      unsubStaff();
      unsubReqs();
    };
  }, [authReady, user]);

  const metrics = useMemo(() => {
    const total = orders.length;
    const completed = orders.filter((o) => o.status === 'completed').length;
    const active = total - completed;
    const totalRevenue = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
    const totalPaid = orders.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
    const outstanding = orders.reduce(
      (sum, o) => sum + (o.remainingBalance || 0),
      0
    );
    return { total, completed, active, totalRevenue, totalPaid, outstanding };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const term = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter === 'unpaid' && o.remainingBalance <= 0) {
        return false;
      }
      if (
        orderStatusFilter !== 'all' &&
        orderStatusFilter !== 'unpaid' &&
        o.status !== orderStatusFilter
      ) {
        return false;
      }
      if (!term) return true;
      return (
        o.orderNumber.toLowerCase().includes(term) ||
        o.trackingToken.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.customerPhone.toLowerCase().includes(term) ||
        o.serviceName.toLowerCase().includes(term)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCustomers = useMemo(() => {
    const term = customerSearch.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.phone.toLowerCase().includes(term) ||
        (c.address || '').toLowerCase().includes(term)
    );
  }, [customers, customerSearch]);

  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending'),
    [accessRequests]
  );

  const sortedOrderUpdates = useMemo(() => {
    const getUpdatedMs = (order: Order): number => {
      const upd = order.updatedAt || order.createdAt;
      if (typeof upd === 'string') {
        const ms = new Date(upd).getTime();
        return Number.isNaN(ms) ? 0 : ms;
      }
      if (upd && typeof (upd as { toDate?: () => Date }).toDate === 'function') {
        return (upd as { toDate: () => Date }).toDate().getTime();
      }
      return 0;
    };
    return [...orders].sort((a, b) => getUpdatedMs(b) - getUpdatedMs(a));
  }, [orders]);

  const updateCounts = useMemo(() => {
    const counts: Record<'all' | PublicUpdateStatusKey, number> = {
      all: sortedOrderUpdates.length,
      pending: 0,
      processing: 0,
      ready: 0,
    };
    for (const order of sortedOrderUpdates) {
      counts[getPublicUpdateStatus(order.status).key] += 1;
    }
    return counts;
  }, [sortedOrderUpdates]);

  const filteredOrderUpdates = useMemo(() => {
    const list =
      updateFilter === 'all'
        ? sortedOrderUpdates
        : sortedOrderUpdates.filter(
            (order) => getPublicUpdateStatus(order.status).key === updateFilter
          );
    return list.slice(0, 8);
  }, [sortedOrderUpdates, updateFilter]);

  if (workerMode) {
    return <WorkerDashboard onSwitchToAdmin={() => setWorkerMode(false)} />;
  }

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const handleSeedData = async () => {
    setSeeding(true);
    try {
      await seedInitialLaundryData(actorName);
      showToast(
        'success',
        'Sample services, customers, workers, and orders have been added.'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load sample data.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleSyncPublicFeed = async () => {
    setSyncingFeed(true);
    try {
      const synced = await syncPublicFeedOrders(orders);
      showToast(
        'success',
        synced > 0
          ? `${synced} orders synced to the public tracking board.`
          : 'All recent orders are already synced to the public board.'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to sync public board.'
      );
    } finally {
      setSyncingFeed(false);
    }
  };

  const handleOrderSubmit = async (payload: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    items: OrderItem[];
    weightKg: number;
    serviceId: string;
    serviceName: string;
    totalPrice: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    estimatedCompletion: string;
    notes?: string;
    status: OrderStatus;
    saveNewCustomer?: boolean;
  }) => {
    if (editingOrder) {
      await updateOrderAdmin({
        order: editingOrder,
        ...payload,
        actorName,
      });
      showToast(
        'success',
        `Order ${editingOrder.orderNumber} updated.`
      );
    } else {
      let customerId = payload.customerId;
      if (payload.saveNewCustomer) {
        customerId = await saveCustomer({
          name: payload.customerName,
          phone: payload.customerPhone,
          totalOrders: 1,
        });
      }
      const created = await createOrder({
        ...payload,
        customerId,
        createdByName: actorName,
      });
      showToast('success', `Order ${created.orderNumber} created.`);
      setReceiptOrder(created);
    }
  };

  const handleSettlePayment = async (order: Order) => {
    try {
      await updateOrderAdmin({
        order,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        items: order.items,
        weightKg: order.weightKg,
        serviceId: order.serviceId,
        serviceName: order.serviceName,
        totalPrice: order.totalPrice,
        paidAmount: order.totalPrice,
        paymentMethod:
          order.paymentMethod === 'Belum Bayar' ? 'Tunai' : order.paymentMethod,
        estimatedCompletion: order.estimatedCompletion,
        notes: order.notes,
        status: order.status,
        actorName,
      });
      showToast(
        'success',
        `Payment for ${order.orderNumber} marked as Paid.`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update payment.'
      );
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    try {
      await deleteOrder(order);
      showToast('success', `Order ${order.orderNumber} deleted.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete order.'
      );
    }
  };

  // Customer form handlers
  const openCustomerModal = (cust: Customer | null) => {
    setEditingCustomer(cust);
    setCustName(cust?.name || '');
    setCustPhone(cust?.phone || '');
    setCustAddress(cust?.address || '');
    setCustNotes(cust?.notes || '');
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveCustomer(
        {
          name: custName,
          phone: custPhone,
          address: custAddress,
          notes: custNotes,
          totalOrders: editingCustomer?.totalOrders || 0,
        },
        editingCustomer?.id
      );
      setCustomerModalOpen(false);
      showToast('success', 'Customer saved.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save customer.'
      );
    }
  };

  // Service form handlers
  const openServiceModal = (srv: LaundryService | null) => {
    setEditingService(srv);
    setSrvName(srv?.name || '');
    setSrvCategory(srv?.category || 'kiloan');
    setSrvUnit(srv?.unit || 'kg');
    setSrvPrice(String(srv?.pricePerUnit ?? 8000));
    setSrvHours(String(srv?.estimatedHours ?? 24));
    setSrvDesc(srv?.description || '');
    setSrvActive(srv?.active ?? true);
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveService(
        {
          name: srvName,
          category: srvCategory,
          unit: srvUnit,
          pricePerUnit: Number(srvPrice) || 0,
          estimatedHours: Number(srvHours) || 24,
          description: srvDesc,
          active: srvActive,
        },
        editingService?.id
      );
      setServiceModalOpen(false);
      showToast('success', 'Laundry service saved.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save service.'
      );
    }
  };

  // Worker form handlers
  const openWorkerModal = (wrk: WorkerProfile | null) => {
    setEditingWorker(wrk);
    setWrkName(wrk?.name || '');
    setWrkPhone(wrk?.phone || '');
    setWrkShift(wrk?.shift || 'Pagi');
    setWrkStation(wrk?.station || 'Wash & Iron');
    setWrkActive(wrk?.active ?? true);
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveWorkerProfile(
        {
          name: wrkName,
          phone: wrkPhone,
          shift: wrkShift,
          station: wrkStation,
          active: wrkActive,
          linkedUid: editingWorker?.linkedUid,
        },
        editingWorker?.id
      );
      setWorkerModalOpen(false);
      showToast('success', 'Worker profile saved.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save worker profile.'
      );
    }
  };

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: Package, count: metrics.active },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'services', label: 'Services & Pricing', icon: Settings },
    {
      id: 'workers',
      label: 'Workers & Access',
      icon: UserCheck,
      count: pendingRequests.length > 0 ? pendingRequests.length : undefined,
    },
  ];

  const sectionTitle: Record<AdminSection, string> = {
    overview: 'Operations Overview',
    orders: 'Order & Payment Management',
    customers: 'Customer Directory',
    services: 'Service & Pricing Catalog',
    workers: 'Workers & Access Control',
  };

  const modalInputClass =
    'w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex transition-colors">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-gradient-to-b from-[#0F2547] via-[#122D59] to-[#0B1B38] dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 border-r border-transparent dark:border-slate-800 text-slate-200 shrink-0 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/10">
          <LaundryBrandMark className="w-9 h-9 shrink-0" />
          <span className="font-display font-bold text-base text-white tracking-tight whitespace-nowrap">
            D Laundry Express
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500 to-sky-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                      active ? 'bg-white/20 text-white' : 'bg-white/10 text-sky-200'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/10">
            <button
              type="button"
              onClick={() => setWorkerMode(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-sky-200 hover:bg-white/10 hover:text-white transition-colors"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Open Worker Mode</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-2">
            <p className="text-xs font-semibold text-white truncate">
              {actorName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Admin · {user?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-gradient-to-b from-[#0F2547] to-[#0B1B38] dark:from-slate-900 dark:to-slate-950 text-white flex flex-col h-full border-r border-slate-800">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <LaundryBrandMark className="w-8 h-8 shrink-0" />
                <span className="font-display font-bold text-base">
                  D Laundry Express
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="text-xs font-mono tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setWorkerMode(true);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-sky-200 hover:bg-white/10 mt-3"
              >
                <Smartphone className="w-4 h-4" />
                <span>Open Worker Mode</span>
              </button>
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => logout()}
                className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 shadow-[0_2px_16px_-6px_rgba(15,37,71,0.08)] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                Admin Panel · D Laundry Express
              </p>
              <h1 className="text-base sm:text-lg font-bold text-[#0F2547] dark:text-white truncate">
                {sectionTitle[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle />
            {services.length === 0 && orders.length === 0 && !loading && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedData}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 rounded-xl hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? 'Loading...' : 'Seed Sample Data'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                setOrderModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#0F2547] to-[#1A3B70] dark:from-sky-600 dark:to-sky-500 rounded-xl shadow-sm hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Order</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {toast && (
            <div
              className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-4 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-medium underline shrink-0"
              >
                Close
              </button>
            </div>
          )}

          {/* SECTION 1: OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* Friendly Welcome Banner with Visual Accent */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
                  <LaundryBubblesAccent className="w-40 h-28 absolute -top-2 -right-2 opacity-75" />
                  <div className="relative flex items-start gap-3.5">
                    <LaundryBrandMark className="w-11 h-11 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                        Hello, {actorName}! Have a productive day
                      </p>
                      <h2 className="text-lg sm:text-xl font-bold text-[#0F2547] dark:text-white mt-0.5">
                        D Laundry Express Operations Summary
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        There are currently{' '}
                        <span className="font-mono font-semibold text-sky-700 dark:text-sky-300">
                          {metrics.active}
                        </span>{' '}
                        active orders in progress and{' '}
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                          {metrics.completed}
                        </span>{' '}
                        completed orders picked up by customers.
                      </p>
                    </div>
                  </div>
                  <div className="relative flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOrder(null);
                        setOrderModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Receive New Laundry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkerMode(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Switch to Worker Mode</span>
                    </button>
                  </div>
                </div>
                <div className="hidden lg:block lg:col-span-4 border-l border-slate-200 dark:border-slate-800">
                  <LaundryImageFrame
                    src={LAUNDRY_IMAGES.folded}
                    alt="Clean folded clothes and towels at D Laundry Express"
                    caption="Consistent Quality"
                    subcaption="Monitor revenue & laundry progress in real time."
                    className="w-full h-full min-h-[160px]"
                  />
                </div>
              </div>

              {services.length === 0 && orders.length === 0 && !loading && (
                <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F2547] dark:text-white">
                      Get Started with D Laundry Express
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                      The database is currently empty. You can seed sample services, customers, and orders in one click or create a new order right away.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedData}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
                  >
                    <Database className="w-4 h-4" />
                    <span>{seeding ? 'Loading Data...' : 'Seed Sample Data'}</span>
                  </button>
                </div>
              )}

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Orders
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#0F2547] dark:text-white mt-2">
                    {metrics.total}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    All recorded transactions
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Orders
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400 mt-2">
                    {metrics.active}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    In progress / ready for pickup
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Completed Orders
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2">
                    {metrics.completed}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Picked up by customers
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Revenue
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#0F2547] dark:text-white mt-2">
                    {formatRupiah(metrics.totalRevenue)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    Outstanding: {formatRupiah(metrics.outstanding)}
                  </p>
                </div>
              </div>

              {/* Pipeline Breakdown */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                    Laundry Stage Distribution
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('orders')}
                    className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    Manage All Orders
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {WORKFLOW_STEPS.map((step) => {
                    const count = orders.filter(
                      (o) => o.status === step.status
                    ).length;
                    return (
                      <button
                        key={step.status}
                        type="button"
                        onClick={() => {
                          setOrderStatusFilter(step.status);
                          setSection('orders');
                        }}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-sky-50/60 dark:hover:bg-sky-950/50 hover:border-sky-200 dark:hover:border-sky-800 text-left transition-all hover:-translate-y-0.5 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <LaundryStepIllustration
                            status={step.status}
                            className="w-9 h-9 shrink-0"
                          />
                          <p className="text-xl font-bold font-mono tabular-nums text-[#0F2547] dark:text-white">
                            {count}
                          </p>
                        </div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                          {step.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Updates (3 Concise Statuses) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                      Order Updates
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Latest order status updates in real time
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {orders.length > 0 && (
                      <button
                        type="button"
                        disabled={syncingFeed}
                        onClick={handleSyncPublicFeed}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/70 transition-colors disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${syncingFeed ? 'animate-spin' : ''}`}
                        />
                        <span>
                          {syncingFeed ? 'Syncing...' : 'Sync Public Board'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOrderStatusFilter('all');
                        setSection('orders');
                      }}
                      className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      View All
                    </button>
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit max-w-full overflow-x-auto"
                    role="tablist"
                    aria-label="Filter order updates"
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
                    Click an order for details
                  </span>
                </div>

                {filteredOrderUpdates.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    {updateFilter === 'all'
                      ? 'No orders in the database yet. Click "New Order" to add one.'
                      : `No orders currently have status "${PUBLIC_UPDATE_STATUS_FILTERS.find((f) => f.key === updateFilter)?.fullLabel}".`}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredOrderUpdates.map((order) => {
                      const updateMeta = getPublicUpdateStatus(order.status);
                      const statusHeadline =
                        order.status === 'ready'
                          ? 'Ready for Pickup'
                          : order.status === 'completed'
                          ? 'Completed'
                          : order.status === 'received'
                          ? 'Not Started'
                          : 'In Progress';
                      return (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => setSelectedOrderDetail(order)}
                          className="w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-sky-50/60 dark:hover:bg-slate-800/60 focus:outline-none focus-visible:bg-sky-50 dark:focus-visible:bg-slate-800 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <LaundryStepIllustration
                              status={order.status}
                              className="w-10 h-10 shrink-0 mt-0.5"
                            />
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-[#0F2547] dark:text-white leading-snug group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                                {order.customerName}{' '}
                                <span className="font-normal text-slate-400 dark:text-slate-500">
                                  -
                                </span>{' '}
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {statusHeadline}
                                </span>
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                                  {order.orderNumber}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[200px]">
                                  {order.serviceName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {order.weightKg} kg
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDateTimeId(order.updatedAt || order.createdAt)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                            <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1">
                              <span
                                title={updateMeta.fullLabel}
                                className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-md border whitespace-nowrap ${updateMeta.badgeClass}`}
                              >
                                {updateMeta.shortLabel}
                              </span>
                              <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                                {formatRupiah(order.totalPrice)}
                              </span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Orders Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                    All Recent Transactions
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection('orders')}
                    className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    View All
                  </button>
                </div>
                {orders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No orders yet. Click &ldquo;New Order&rdquo; to get started.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-4">Order No.</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Service</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Total</th>
                          <th className="py-2.5 px-4 text-right">Balance</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {orders.slice(0, 6).map((order) => (
                          <tr
                            key={order.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-sky-300">
                              {order.orderNumber}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {order.customerName}
                              </p>
                              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                {order.customerPhone}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                              {order.serviceName} ·{' '}
                              <span className="font-mono tabular-nums">
                                {order.weightKg} kg
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <StatusBadge status={order.status} compact />
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
                              {formatRupiah(order.totalPrice)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold">
                              <span
                                className={
                                  order.remainingBalance > 0
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }
                              >
                                {order.remainingBalance === 0
                                  ? 'Paid'
                                  : formatRupiah(order.remainingBalance)}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(order)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                Receipt
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: ORDERS MANAGEMENT */}
          {section === 'orders' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order no., tracking code, name, or phone..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                  <button
                    type="button"
                    onClick={() => setOrderStatusFilter('all')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                      orderStatusFilter === 'all'
                        ? 'bg-[#0F2547] dark:bg-sky-600 text-white border-[#0F2547] dark:border-sky-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderStatusFilter('unpaid')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                      orderStatusFilter === 'unpaid'
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/60'
                    }`}
                  >
                    Unpaid
                  </button>
                  {WORKFLOW_STEPS.map((step) => (
                    <button
                      key={step.status}
                      type="button"
                      onClick={() => setOrderStatusFilter(step.status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                        orderStatusFilter === step.status
                          ? 'bg-[#0F2547] dark:bg-sky-600 text-white border-[#0F2547] dark:border-sky-600'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {step.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {loading ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Loading orders...
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No orders match your search.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOrder(null);
                        setOrderModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create New Order
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4">Order & Token</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Service & Weight</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Est. Completion</th>
                          <th className="py-3 px-4 text-right">Total</th>
                          <th className="py-3 px-4 text-right">Balance</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {filteredOrders.map((order) => (
                          <tr
                            key={order.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                {order.orderNumber}
                              </p>
                              <p className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                                {order.trackingToken}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {order.customerName}
                              </p>
                              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                                {order.customerPhone}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                                {order.serviceName}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {order.weightKg} kg · {order.itemsSummary}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <StatusBadge status={order.status} compact />
                            </td>
                            <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatDateTimeId(order.estimatedCompletion)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
                              {formatRupiah(order.totalPrice)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                              {order.remainingBalance === 0 ? (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Paid
                                </span>
                              ) : (
                                <div className="flex flex-col items-end gap-1">
                                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                                    {formatRupiah(order.remainingBalance)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleSettlePayment(order)}
                                    className="text-[11px] font-sans font-medium text-sky-700 dark:text-sky-400 hover:underline"
                                  >
                                    Mark Paid
                                  </button>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  title="Print Receipt & QR"
                                  onClick={() => setReceiptOrder(order)}
                                  className="p-2 text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-lg"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Edit Order"
                                  onClick={() => {
                                    setEditingOrder(order);
                                    setOrderModalOpen(true);
                                  }}
                                  className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete Order"
                                  onClick={() => handleDeleteOrder(order)}
                                  className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 3: CUSTOMERS */}
          {section === 'customers' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer name, phone, or address..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openCustomerModal(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add Customer
                </button>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {filteredCustomers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No customers added yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4">Customer Name</th>
                          <th className="py-3 px-4">Phone</th>
                          <th className="py-3 px-4">Address</th>
                          <th className="py-3 px-4">Notes</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {filteredCustomers.map((c) => (
                          <tr
                            key={c.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                              {c.name}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                              {c.phone}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                              {c.address || '-'}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                              {c.notes || '-'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openCustomerModal(c)}
                                  className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeCustomer(c.id)}
                                  className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: SERVICES & PRICING */}
          {section === 'services' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Manage service types, billing units, prices, and turnaround estimates.
                </p>
                <button
                  type="button"
                  onClick={() => openServiceModal(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add Service
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {services.length === 0 ? (
                  <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No services registered yet. Add a service or click &ldquo;Seed Sample Data&rdquo;.
                  </div>
                ) : (
                  services.map((srv) => (
                    <div
                      key={srv.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {formatCategoryLabel(srv.category)} · Unit {srv.unit}
                          </span>
                          <span
                            className={
                              srv.active
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-slate-400 dark:text-slate-500'
                            }
                          >
                            {srv.active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#0F2547] dark:text-white mt-1">
                          {srv.name}
                        </h3>
                        <p className="text-lg font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400 mt-2">
                          {formatRupiah(srv.pricePerUnit)}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            /{srv.unit}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Est. turnaround: {srv.estimatedHours} hours
                        </p>
                        {srv.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                            {srv.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => openServiceModal(srv)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => removeService(srv.id)}
                          className="px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: WORKERS & STAFF ACCESS */}
          {section === 'workers' && (
            <div className="space-y-6">
              {/* Pending Access Requests */}
              {pendingRequests.length > 0 && (
                <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                    New Staff Access Requests ({pendingRequests.length})
                  </h2>
                  <div className="space-y-2.5">
                    {pendingRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {req.name}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {req.email} {req.phone ? `· ${req.phone}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              approveAccessRequest(req, 'worker').then(() =>
                                showToast(
                                  'success',
                                  `${req.name} approved as Worker.`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve Worker
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              approveAccessRequest(req, 'admin').then(() =>
                                showToast(
                                  'success',
                                  `${req.name} approved as Admin.`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F2547] dark:bg-slate-700 rounded-lg hover:bg-slate-800 dark:hover:bg-slate-600"
                          >
                            Approve Admin
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectAccessRequest(req)}
                            className="px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Operational Worker Roster */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                      Laundry Staff Roster
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Manage work shifts and assigned stations for operations staff.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openWorkerModal(null)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Worker
                  </button>
                </div>

                {workers.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No workers registered yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4">Worker Name</th>
                          <th className="py-3 px-4">Phone</th>
                          <th className="py-3 px-4">Shift</th>
                          <th className="py-3 px-4">Station</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {workers.map((w) => (
                          <tr
                            key={w.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                              {w.name}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                              {w.phone}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                              {formatShiftLabel(w.shift)}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                              {w.station || '-'}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <span
                                className={
                                  w.active
                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                    : 'text-slate-400 dark:text-slate-500'
                                }
                              >
                                {w.active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openWorkerModal(w)}
                                  className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeWorkerProfile(w.id)}
                                  className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Staff RBAC Accounts */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-sm font-semibold text-[#0F2547] dark:text-white">
                    Registered Login Accounts (RBAC)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Email and password accounts with access to the Admin Panel or Worker Mode.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Account Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {staffList.length === 0 && user && (
                        <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {staffProfile?.name || user.displayName || 'Main Admin'}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                            {user.email}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#0F2547] dark:text-sky-300">
                            Admin (Main Staff)
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-xs font-medium px-2.5 py-1 rounded-lg border bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
                              Active
                            </span>
                          </td>
                        </tr>
                      )}
                      {staffList.map((st) => (
                        <tr
                          key={st.uid}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                        >
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {st.name}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                            {st.email}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={st.role}
                              disabled={st.uid === user?.uid}
                              onChange={(e) =>
                                updateStaffAccount(st, {
                                  role: e.target.value as StaffRole,
                                  active: st.active,
                                })
                              }
                              className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                            >
                              <option value="admin">Admin</option>
                              <option value="worker">Worker</option>
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              disabled={st.uid === user?.uid}
                              onClick={() =>
                                updateStaffAccount(st, {
                                  role: st.role,
                                  active: !st.active,
                                })
                              }
                              className={`text-xs font-medium px-2.5 py-1 rounded-lg border disabled:opacity-50 ${
                                st.active
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {st.active ? 'Active' : 'Inactive'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <OrderFormModal
        open={orderModalOpen}
        editingOrder={editingOrder}
        customers={customers}
        services={services}
        onClose={() => {
          setOrderModalOpen(false);
          setEditingOrder(null);
        }}
        onSubmit={handleOrderSubmit}
      />

      <ReceiptModal
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
      />

      {/* Customer Modal */}
      {customerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingCustomer ? 'Edit Customer' : 'Add Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setCustomerModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className={`${modalInputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Preference Notes
                </label>
                <input
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Service Modal */}
      {serviceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingService ? 'Edit Service' : 'Add Laundry Service'}
              </h3>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveService} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Service Name *
                </label>
                <input
                  type="text"
                  required
                  value={srvName}
                  onChange={(e) => setSrvName(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={srvCategory}
                    onChange={(e) =>
                      setSrvCategory(e.target.value as ServiceCategory)
                    }
                    className={modalInputClass}
                  >
                    <option value="kiloan">By Weight</option>
                    <option value="satuan">Per Piece</option>
                    <option value="express">Express</option>
                    <option value="khusus">Special Care</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Unit
                  </label>
                  <select
                    value={srvUnit}
                    onChange={(e) => setSrvUnit(e.target.value as ServiceUnit)}
                    className={modalInputClass}
                  >
                    <option value="kg">kg</option>
                    <option value="pcs">pcs</option>
                    <option value="m2">m2</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Price per Unit (IDR) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={srvPrice}
                    onChange={(e) => setSrvPrice(e.target.value)}
                    className={`${modalInputClass} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Est. Hours *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="720"
                    required
                    value={srvHours}
                    onChange={(e) => setSrvHours(e.target.value)}
                    className={`${modalInputClass} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={srvDesc}
                  onChange={(e) => setSrvDesc(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={srvActive}
                  onChange={(e) => setSrvActive(e.target.checked)}
                />
                Active service available for new orders
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setServiceModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Worker Modal */}
      {workerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingWorker ? 'Edit Worker' : 'Add New Worker'}
              </h3>
              <button
                type="button"
                onClick={() => setWorkerModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveWorker} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Worker Name *
                </label>
                <input
                  type="text"
                  required
                  value={wrkName}
                  onChange={(e) => setWrkName(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={wrkPhone}
                  onChange={(e) => setWrkPhone(e.target.value)}
                  className={`${modalInputClass} font-mono`}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Work Shift
                  </label>
                  <select
                    value={wrkShift}
                    onChange={(e) => setWrkShift(e.target.value as WorkerShift)}
                    className={modalInputClass}
                  >
                    <option value="Pagi">Morning</option>
                    <option value="Siang">Afternoon</option>
                    <option value="Malam">Night</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Station
                  </label>
                  <input
                    type="text"
                    value={wrkStation}
                    onChange={(e) => setWrkStation(e.target.value)}
                    className={modalInputClass}
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={wrkActive}
                  onChange={(e) => setWrkActive(e.target.checked)}
                />
                Worker is active
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setWorkerModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <AdminOrderDetailModal
        order={selectedOrderDetail}
        onClose={() => setSelectedOrderDetail(null)}
        onEdit={(order) => {
          setEditingOrder(order);
          setOrderModalOpen(true);
        }}
        onOpenReceipt={(order) => setReceiptOrder(order)}
      />
    </div>
  );
}
