import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AccessRequest,
  BLUEPRINT_LIMITS,
  Customer,
  getNextStatusMeta,
  getPublicDisplayName,
  getStatusMeta,
  LaundryService,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PublicStatusHistoryEntry,
  StaffAccount,
  StaffRole,
  StatusHistoryEntry,
  WorkerProfile,
  WorkerShift,
} from '../types/laundry';

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ORD-${y}${m}${d}-${suffix}`;
}

export function generateTrackingToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = 'DLX-';
  for (let i = 0; i < 8; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function buildItemsSummary(items: OrderItem[]): string {
  const parts = items
    .filter((it) => it.name.trim().length > 0 && it.qty > 0)
    .slice(0, BLUEPRINT_LIMITS.MAX_ITEMS)
    .map((it) => `${it.name.trim()} (${it.qty} ${it.unit.trim() || 'pcs'})`);
  const joined = parts.join(', ') || 'Regular Laundry';
  return joined.slice(0, BLUEPRINT_LIMITS.MAX_SUMMARY_LENGTH);
}

function toPublicHistory(
  history: StatusHistoryEntry[]
): PublicStatusHistoryEntry[] {
  return history.slice(0, BLUEPRINT_LIMITS.MAX_HISTORY).map((entry) => ({
    status: entry.status,
    label: entry.label,
    timestampIso: entry.timestampIso,
    workerName: entry.workerName.split(' ')[0] || 'Staff',
  }));
}

// ============================================================================
// Orders & Public Tracking (Atomic Batch Operations)
// ============================================================================

export interface CreateOrderInput {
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
  createdByName: string;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('User is not authenticated.');

  const id = generateSafeId('ord');
  const orderNumber = generateOrderNumber();
  const trackingToken = generateTrackingToken();
  const nowIso = new Date().toISOString();

  const cleanItems = input.items
    .filter((i) => i.name.trim().length > 0 && i.qty > 0)
    .slice(0, BLUEPRINT_LIMITS.MAX_ITEMS)
    .map((i) => ({
      name: sanitizeText(i.name, 60),
      qty: Math.max(1, Math.round(i.qty * 100) / 100),
      unit: sanitizeText(i.unit || 'pcs', 20),
    }));

  const safeItems =
    cleanItems.length > 0 ? cleanItems : [{ name: 'Mixed Clothes', qty: 1, unit: 'package' }];

  const totalPrice = Math.max(0, Math.round(input.totalPrice));
  const paidAmount = Math.min(totalPrice, Math.max(0, Math.round(input.paidAmount)));
  const remainingBalance = Math.max(0, totalPrice - paidAmount);
  const itemsSummary = buildItemsSummary(safeItems);
  const receivedMeta = getStatusMeta('received');

  const initialHistory: StatusHistoryEntry[] = [
    {
      status: 'received',
      label: receivedMeta.label,
      timestampIso: nowIso,
      workerId: uid,
      workerName: sanitizeText(input.createdByName || 'Admin', BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    },
  ];

  const orderDoc: Record<string, unknown> = {
    id,
    orderNumber,
    trackingToken,
    customerName: sanitizeText(input.customerName, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    customerPhone: sanitizeText(input.customerPhone, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
    items: safeItems,
    itemsSummary,
    weightKg: Math.max(0, Math.min(10000, Number(input.weightKg) || 0)),
    serviceId: sanitizeText(input.serviceId, BLUEPRINT_LIMITS.MAX_ID_LENGTH),
    serviceName: sanitizeText(input.serviceName, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    totalPrice,
    paidAmount,
    remainingBalance,
    paymentMethod: input.paymentMethod,
    estimatedCompletion: sanitizeText(input.estimatedCompletion, 60),
    status: 'received' as OrderStatus,
    statusHistory: initialHistory,
    lastWorkerId: uid,
    lastWorkerName: sanitizeText(input.createdByName || 'Admin', BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.customerId?.trim()) {
    orderDoc.customerId = sanitizeText(input.customerId, BLUEPRINT_LIMITS.MAX_ID_LENGTH);
  }
  if (input.notes?.trim()) {
    orderDoc.notes = sanitizeText(input.notes, BLUEPRINT_LIMITS.MAX_NOTES_LENGTH);
  }

  const publicDoc = {
    trackingToken,
    orderNumber,
    serviceName: orderDoc.serviceName,
    weightKg: orderDoc.weightKg,
    itemsSummary,
    status: 'received' as OrderStatus,
    estimatedCompletion: orderDoc.estimatedCompletion,
    totalPrice,
    paidAmount,
    remainingBalance,
    statusHistory: toPublicHistory(initialHistory),
    updatedAt: serverTimestamp(),
  };

  const publicDisplayName = getPublicDisplayName(input.customerName);
  const publicFeedDoc: Record<string, unknown> = {
    orderId: id,
    orderNumber,
    serviceName: orderDoc.serviceName,
    weightKg: orderDoc.weightKg,
    status: 'received' as OrderStatus,
    estimatedCompletion: orderDoc.estimatedCompletion,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (publicDisplayName) {
    publicFeedDoc.customerDisplayName = publicDisplayName;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', id), orderDoc);
    batch.set(doc(db, 'publicTracking', trackingToken), publicDoc);
    batch.set(doc(db, 'publicFeed', id), publicFeedDoc);
    await batch.commit();
    return {
      ...(orderDoc as unknown as Order),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
  }
}

export interface UpdateOrderAdminInput {
  order: Order;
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
  actorName: string;
}

export async function updateOrderAdmin(input: UpdateOrderAdminInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('User is not authenticated.');

  const { order } = input;
  const cleanItems = input.items
    .filter((i) => i.name.trim().length > 0 && i.qty > 0)
    .slice(0, BLUEPRINT_LIMITS.MAX_ITEMS)
    .map((i) => ({
      name: sanitizeText(i.name, 60),
      qty: Math.max(1, Math.round(i.qty * 100) / 100),
      unit: sanitizeText(i.unit || 'pcs', 20),
    }));
  const safeItems =
    cleanItems.length > 0 ? cleanItems : [{ name: 'Mixed Clothes', qty: 1, unit: 'package' }];

  const totalPrice = Math.max(0, Math.round(input.totalPrice));
  const paidAmount = Math.min(totalPrice, Math.max(0, Math.round(input.paidAmount)));
  const remainingBalance = Math.max(0, totalPrice - paidAmount);
  const itemsSummary = buildItemsSummary(safeItems);

  let nextHistory = [...order.statusHistory];
  if (input.status !== order.status) {
    const meta = getStatusMeta(input.status);
    nextHistory = [
      ...nextHistory,
      {
        status: input.status,
        label: meta.label,
        timestampIso: new Date().toISOString(),
        workerId: uid,
        workerName: sanitizeText(input.actorName || 'Admin', BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
      },
    ].slice(-BLUEPRINT_LIMITS.MAX_HISTORY);
  }

  const orderUpdate: Record<string, unknown> = {
    customerName: sanitizeText(input.customerName, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    customerPhone: sanitizeText(input.customerPhone, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
    items: safeItems,
    itemsSummary,
    weightKg: Math.max(0, Math.min(10000, Number(input.weightKg) || 0)),
    serviceId: sanitizeText(input.serviceId, BLUEPRINT_LIMITS.MAX_ID_LENGTH),
    serviceName: sanitizeText(input.serviceName, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    totalPrice,
    paidAmount,
    remainingBalance,
    paymentMethod: input.paymentMethod,
    estimatedCompletion: sanitizeText(input.estimatedCompletion, 60),
    status: input.status,
    statusHistory: nextHistory,
    lastWorkerId: uid,
    lastWorkerName: sanitizeText(input.actorName || 'Admin', BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    updatedAt: serverTimestamp(),
  };
  if (input.notes?.trim()) {
    orderUpdate.notes = sanitizeText(input.notes, BLUEPRINT_LIMITS.MAX_NOTES_LENGTH);
  }

  const publicUpdate = {
    serviceName: orderUpdate.serviceName,
    weightKg: orderUpdate.weightKg,
    itemsSummary,
    status: input.status,
    estimatedCompletion: orderUpdate.estimatedCompletion,
    totalPrice,
    paidAmount,
    remainingBalance,
    statusHistory: toPublicHistory(nextHistory),
    updatedAt: serverTimestamp(),
  };

  try {
    const feedSnap = await getDoc(doc(db, 'publicFeed', order.id));
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), orderUpdate);
    batch.update(doc(db, 'publicTracking', order.trackingToken), publicUpdate);
    const publicDisplayName = getPublicDisplayName(input.customerName);
    if (feedSnap.exists()) {
      const feedUpdate: Record<string, unknown> = {
        serviceName: orderUpdate.serviceName,
        weightKg: orderUpdate.weightKg,
        status: input.status,
        estimatedCompletion: orderUpdate.estimatedCompletion,
        updatedAt: serverTimestamp(),
      };
      if (publicDisplayName) {
        feedUpdate.customerDisplayName = publicDisplayName;
      }
      batch.update(doc(db, 'publicFeed', order.id), feedUpdate);
    } else {
      const feedCreate: Record<string, unknown> = {
        orderId: order.id,
        orderNumber: order.orderNumber,
        serviceName: orderUpdate.serviceName,
        weightKg: orderUpdate.weightKg,
        status: input.status,
        estimatedCompletion: orderUpdate.estimatedCompletion,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (publicDisplayName) {
        feedCreate.customerDisplayName = publicDisplayName;
      }
      batch.set(doc(db, 'publicFeed', order.id), feedCreate);
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function advanceOrderStatus(
  order: Order,
  workerName: string
): Promise<OrderStatus> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('User is not authenticated.');

  const nextMeta = getNextStatusMeta(order.status);
  if (!nextMeta) {
    throw new Error('This order is already Completed and cannot be advanced further.');
  }

  const cleanWorkerName = sanitizeText(
    workerName || 'Staff',
    BLUEPRINT_LIMITS.MAX_NAME_LENGTH
  );
  const newEntry: StatusHistoryEntry = {
    status: nextMeta.status,
    label: nextMeta.label,
    timestampIso: new Date().toISOString(),
    workerId: uid,
    workerName: cleanWorkerName,
  };
  const nextHistory = [...order.statusHistory, newEntry].slice(
    -BLUEPRINT_LIMITS.MAX_HISTORY
  );

  try {
    const feedSnap = await getDoc(doc(db, 'publicFeed', order.id));
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: nextMeta.status,
      statusHistory: nextHistory,
      lastWorkerId: uid,
      lastWorkerName: cleanWorkerName,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicTracking', order.trackingToken), {
      status: nextMeta.status,
      statusHistory: toPublicHistory(nextHistory),
      updatedAt: serverTimestamp(),
    });
    if (feedSnap.exists()) {
      batch.update(doc(db, 'publicFeed', order.id), {
        status: nextMeta.status,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return nextMeta.status;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function deleteOrder(order: Order): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', order.id));
    batch.delete(doc(db, 'publicTracking', order.trackingToken));
    batch.delete(doc(db, 'publicFeed', order.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `orders/${order.id}`);
  }
}

export async function syncPublicFeedOrders(orders: Order[]): Promise<number> {
  const recent = orders.slice(0, 30);
  let synced = 0;
  const batch = writeBatch(db);
  for (const order of recent) {
    const snap = await getDoc(doc(db, 'publicFeed', order.id));
    const publicDisplayName = getPublicDisplayName(order.customerName);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        orderId: order.id,
        orderNumber: order.orderNumber,
        serviceName: sanitizeText(order.serviceName, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
        weightKg: Math.max(0, Math.min(10000, Number(order.weightKg) || 0)),
        status: order.status,
        estimatedCompletion: sanitizeText(order.estimatedCompletion, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (publicDisplayName) {
        payload.customerDisplayName = publicDisplayName;
      }
      batch.set(doc(db, 'publicFeed', order.id), payload);
      synced++;
    } else if (
      publicDisplayName &&
      snap.data()?.customerDisplayName !== publicDisplayName
    ) {
      batch.update(doc(db, 'publicFeed', order.id), {
        customerDisplayName: publicDisplayName,
        updatedAt: serverTimestamp(),
      });
      synced++;
    }
  }
  if (synced > 0) {
    await batch.commit();
  }
  return synced;
}

// ============================================================================
// Customers CRUD
// ============================================================================

export async function saveCustomer(
  data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateSafeId('cust');
  const payload: Record<string, unknown> = {
    id,
    name: sanitizeText(data.name, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    phone: sanitizeText(data.phone, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
    totalOrders: Math.max(0, Math.round(data.totalOrders || 0)),
    updatedAt: serverTimestamp(),
  };
  if (data.address?.trim()) {
    payload.address = sanitizeText(data.address, BLUEPRINT_LIMITS.MAX_ADDRESS_LENGTH);
  }
  if (data.notes?.trim()) {
    payload.notes = sanitizeText(data.notes, BLUEPRINT_LIMITS.MAX_NOTES_LENGTH);
  }
  try {
    if (existingId) {
      await updateDoc(doc(db, 'customers', id), payload);
    } else {
      await setDoc(doc(db, 'customers', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `customers/${id}`
    );
  }
}

export async function removeCustomer(customerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customers/${customerId}`);
  }
}

// ============================================================================
// Laundry Services CRUD
// ============================================================================

export async function saveService(
  data: Omit<LaundryService, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateSafeId('srv');
  const payload: Record<string, unknown> = {
    id,
    name: sanitizeText(data.name, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    category: data.category,
    unit: data.unit,
    pricePerUnit: Math.max(0, Math.round(data.pricePerUnit)),
    estimatedHours: Math.max(1, Math.min(720, Math.round(data.estimatedHours))),
    active: Boolean(data.active),
    updatedAt: serverTimestamp(),
  };
  if (data.description?.trim()) {
    payload.description = sanitizeText(data.description, 250);
  }
  try {
    if (existingId) {
      await updateDoc(doc(db, 'services', id), payload);
    } else {
      await setDoc(doc(db, 'services', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `services/${id}`
    );
  }
}

export async function removeService(serviceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `services/${serviceId}`);
  }
}

// ============================================================================
// Worker Roster & Staff RBAC CRUD
// ============================================================================

export async function saveWorkerProfile(
  data: {
    name: string;
    phone: string;
    shift: WorkerShift;
    station?: string;
    active: boolean;
    linkedUid?: string;
  },
  existingId?: string
): Promise<string> {
  const id = existingId || generateSafeId('wrk');
  const payload: Record<string, unknown> = {
    id,
    name: sanitizeText(data.name, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
    phone: sanitizeText(data.phone, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
    shift: data.shift,
    active: Boolean(data.active),
    updatedAt: serverTimestamp(),
  };
  if (data.station?.trim()) {
    payload.station = sanitizeText(data.station, 80);
  }
  if (data.linkedUid?.trim()) {
    payload.linkedUid = sanitizeText(data.linkedUid, BLUEPRINT_LIMITS.MAX_ID_LENGTH);
  }
  try {
    if (existingId) {
      await updateDoc(doc(db, 'workers', id), payload);
    } else {
      await setDoc(doc(db, 'workers', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `workers/${id}`
    );
  }
}

export async function removeWorkerProfile(workerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workers', workerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `workers/${workerId}`);
  }
}

export async function approveAccessRequest(
  req: AccessRequest,
  assignedRole: StaffRole
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const staffPayload: Record<string, unknown> = {
      uid: req.uid,
      name: sanitizeText(req.name, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
      email: sanitizeText(req.email, 150),
      role: assignedRole,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (req.phone?.trim()) {
      staffPayload.phone = sanitizeText(req.phone, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH);
    }
    batch.set(doc(db, 'staff', req.uid), staffPayload);
    batch.update(doc(db, 'accessRequests', req.uid), {
      status: 'approved',
      requestedRole: assignedRole,
      updatedAt: serverTimestamp(),
    });
    if (assignedRole === 'worker') {
      const workerId = `wrk_${req.uid.slice(0, 16)}`;
      batch.set(doc(db, 'workers', workerId), {
        id: workerId,
        name: sanitizeText(req.name, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
        phone: sanitizeText(req.phone || '08120000000', BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
        shift: 'Pagi',
        station: 'Wash & Iron',
        active: true,
        linkedUid: req.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staff/${req.uid}`);
  }
}

export async function rejectAccessRequest(req: AccessRequest): Promise<void> {
  try {
    await updateDoc(doc(db, 'accessRequests', req.uid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `accessRequests/${req.uid}`);
  }
}

export async function updateStaffAccount(
  staff: StaffAccount,
  updates: { role: StaffRole; active: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'staff', staff.uid), {
      role: updates.role,
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `staff/${staff.uid}`);
  }
}

// ============================================================================
// Sample Data Seeding (Explicit Admin Action Only, <= 10 docs)
// ============================================================================

export async function seedInitialLaundryData(actorName: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in as Admin.');

  const hasExistingServices = await queryLimitOne('services');
  if (!hasExistingServices) {
    const sampleServices: Array<Omit<LaundryService, 'createdAt' | 'updatedAt'>> = [
      {
        id: 'srv_cuci_komplit_reguler',
        name: 'Regular Full Service (Wash + Dry + Iron)',
        category: 'kiloan',
        unit: 'kg',
        pricePerUnit: 8000,
        estimatedHours: 48,
        description: 'Separate wash per customer, hygienic drying, and neat steam ironing.',
        active: true,
      },
      {
        id: 'srv_cuci_komplit_express',
        name: 'Express Full Service (6 Hours)',
        category: 'express',
        unit: 'kg',
        pricePerUnit: 15000,
        estimatedHours: 6,
        description: 'Priority service finished in 6 hours with premium fabric fragrance.',
        active: true,
      },
      {
        id: 'srv_setrika_saja',
        name: 'Steam Iron & Fold',
        category: 'kiloan',
        unit: 'kg',
        pricePerUnit: 6000,
        estimatedHours: 24,
        description: 'Steam ironing for clean clothes finished with fabric refresher.',
        active: true,
      },
      {
        id: 'srv_bedcover_jumbo',
        name: 'Bedcover & Jumbo Blanket Wash',
        category: 'satuan',
        unit: 'pcs',
        pricePerUnit: 35000,
        estimatedHours: 48,
        description: 'Deep anti-mite wash for king and queen size bedcovers.',
        active: true,
      },
    ];

    const batch = writeBatch(db);
    for (const srv of sampleServices) {
      batch.set(doc(db, 'services', srv.id), {
        ...srv,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'customers', 'cust_contoh_1'), {
      id: 'cust_contoh_1',
      name: 'Rina Kusuma',
      phone: '081234567890',
      address: '14 Melati St, South Jakarta',
      notes: 'Light lavender fragrance preference',
      totalOrders: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'workers', 'wrk_contoh_1'), {
      id: 'wrk_contoh_1',
      name: 'Budi Santoso',
      phone: '081398765432',
      shift: 'Pagi',
      station: 'Washer & Dryer',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }

  const hasExistingOrders = await queryLimitOne('orders');
  if (!hasExistingOrders) {
    const estDate = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
    await createOrder({
      customerId: 'cust_contoh_1',
      customerName: 'Rina Kusuma',
      customerPhone: '081234567890',
      items: [
        { name: 'Work Shirts & T-Shirts', qty: 4.5, unit: 'kg' },
      ],
      weightKg: 4.5,
      serviceId: 'srv_cuci_komplit_express',
      serviceName: 'Express Full Service (6 Hours)',
      totalPrice: 67500,
      paidAmount: 50000,
      paymentMethod: 'QRIS',
      estimatedCompletion: estDate,
      notes: 'Separate white shirts from dark clothes',
      createdByName: actorName,
    });
  }
}

export async function seedPresentationSamples(actorName: string): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in as Admin.');

  const safeActor = sanitizeText(actorName || 'Admin', BLUEPRINT_LIMITS.MAX_NAME_LENGTH);
  const nowMs = Date.now();
  const stageOrder: OrderStatus[] = [
    'received',
    'washing',
    'drying',
    'ironing',
    'ready',
    'completed',
  ];

  const samples: Array<{
    id: string;
    orderNumber: string;
    trackingToken: string;
    customerName: string;
    customerPhone: string;
    items: OrderItem[];
    weightKg: number;
    serviceId: string;
    serviceName: string;
    totalPrice: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    estHoursOffset: number;
    targetStatus: OrderStatus;
    notes: string;
  }> = [
    {
      id: 'ord_sample_received',
      orderNumber: 'ORD-SMP-01',
      trackingToken: 'DLX-SMP001AA',
      customerName: 'Budi Pratama (Sample)',
      customerPhone: '081200001001',
      items: [{ name: 'Daily Shirts & Pants', qty: 3.5, unit: 'kg' }],
      weightKg: 3.5,
      serviceId: 'srv_cuci_komplit_reguler',
      serviceName: 'Regular Full Service',
      totalPrice: 28000,
      paidAmount: 0,
      paymentMethod: 'Belum Bayar',
      estHoursOffset: 36,
      targetStatus: 'received',
      notes: 'Sample status: Not Started (waiting to be washed)',
    },
    {
      id: 'ord_sample_washing',
      orderNumber: 'ORD-SMP-02',
      trackingToken: 'DLX-SMP002BB',
      customerName: 'Siti Rahmawati (Sample)',
      customerPhone: '081200001002',
      items: [{ name: 'Work Shirts & Hijabs', qty: 4, unit: 'kg' }],
      weightKg: 4,
      serviceId: 'srv_cuci_komplit_express',
      serviceName: 'Express Full Service (6 Hours)',
      totalPrice: 60000,
      paidAmount: 60000,
      paymentMethod: 'QRIS',
      estHoursOffset: 5,
      targetStatus: 'washing',
      notes: 'Sample status: In Progress (currently washing)',
    },
    {
      id: 'ord_sample_drying',
      orderNumber: 'ORD-SMP-03',
      trackingToken: 'DLX-SMP003CC',
      customerName: 'Andi Wijaya (Sample)',
      customerPhone: '081200001003',
      items: [{ name: 'Mixed Family Clothes', qty: 5, unit: 'kg' }],
      weightKg: 5,
      serviceId: 'srv_cuci_komplit_reguler',
      serviceName: 'Regular Full Service',
      totalPrice: 40000,
      paidAmount: 20000,
      paymentMethod: 'Transfer',
      estHoursOffset: 18,
      targetStatus: 'drying',
      notes: 'Sample status: In Progress (currently drying)',
    },
    {
      id: 'ord_sample_ironing',
      orderNumber: 'ORD-SMP-04',
      trackingToken: 'DLX-SMP004DD',
      customerName: 'Maya Lestari (Sample)',
      customerPhone: '081200001004',
      items: [{ name: 'Blouses & White Shirts', qty: 3, unit: 'kg' }],
      weightKg: 3,
      serviceId: 'srv_setrika_saja',
      serviceName: 'Steam Iron & Fold',
      totalPrice: 18000,
      paidAmount: 18000,
      paymentMethod: 'Tunai',
      estHoursOffset: 6,
      targetStatus: 'ironing',
      notes: 'Sample status: In Progress (currently ironing)',
    },
    {
      id: 'ord_sample_ready',
      orderNumber: 'ORD-SMP-05',
      trackingToken: 'DLX-SMP005EE',
      customerName: 'Deni Kurniawan (Sample)',
      customerPhone: '081200001005',
      items: [{ name: 'King Size Bedcover', qty: 2, unit: 'pcs' }],
      weightKg: 2,
      serviceId: 'srv_bedcover_jumbo',
      serviceName: 'Bedcover & Jumbo Blanket Wash',
      totalPrice: 70000,
      paidAmount: 50000,
      paymentMethod: 'QRIS',
      estHoursOffset: 0,
      targetStatus: 'ready',
      notes: 'Sample status: Ready for Pickup at counter',
    },
    {
      id: 'ord_sample_completed',
      orderNumber: 'ORD-SMP-06',
      trackingToken: 'DLX-SMP006FF',
      customerName: 'Nadia Putri (Sample)',
      customerPhone: '081200001006',
      items: [{ name: 'Office Uniforms & Pants', qty: 2.5, unit: 'kg' }],
      weightKg: 2.5,
      serviceId: 'srv_cuci_komplit_express',
      serviceName: 'Express Full Service (6 Hours)',
      totalPrice: 37500,
      paidAmount: 37500,
      paymentMethod: 'Tunai',
      estHoursOffset: -4,
      targetStatus: 'completed',
      notes: 'Sample status: Completed (picked up)',
    },
  ];

  let createdCount = 0;
  try {
    const batch = writeBatch(db);
    for (const s of samples) {
      const existingOrder = await getDoc(doc(db, 'orders', s.id));
      const existingFeed = await getDoc(doc(db, 'publicFeed', s.id));
      const estimatedCompletion = new Date(
        nowMs + s.estHoursOffset * 3600 * 1000
      ).toISOString();

      if (!existingOrder.exists()) {
        const targetIdx = stageOrder.indexOf(s.targetStatus);
        const statusHistory: StatusHistoryEntry[] = stageOrder
          .slice(0, targetIdx + 1)
          .map((st, idx) => ({
            status: st,
            label: getStatusMeta(st).label,
            timestampIso: new Date(
              nowMs - (targetIdx - idx + 1) * 45 * 60 * 1000
            ).toISOString(),
            workerId: uid,
            workerName: safeActor,
          }));
        const itemsSummary = buildItemsSummary(s.items);
        const remainingBalance = Math.max(0, s.totalPrice - s.paidAmount);

        batch.set(doc(db, 'orders', s.id), {
          id: s.id,
          orderNumber: s.orderNumber,
          trackingToken: s.trackingToken,
          customerName: s.customerName,
          customerPhone: s.customerPhone,
          items: s.items,
          itemsSummary,
          weightKg: s.weightKg,
          serviceId: s.serviceId,
          serviceName: s.serviceName,
          totalPrice: s.totalPrice,
          paidAmount: s.paidAmount,
          remainingBalance,
          paymentMethod: s.paymentMethod,
          estimatedCompletion,
          notes: s.notes,
          status: s.targetStatus,
          statusHistory,
          lastWorkerId: uid,
          lastWorkerName: safeActor,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'publicTracking', s.trackingToken), {
          trackingToken: s.trackingToken,
          orderNumber: s.orderNumber,
          serviceName: s.serviceName,
          weightKg: s.weightKg,
          itemsSummary,
          status: s.targetStatus,
          estimatedCompletion,
          totalPrice: s.totalPrice,
          paidAmount: s.paidAmount,
          remainingBalance,
          statusHistory: toPublicHistory(statusHistory),
          updatedAt: serverTimestamp(),
        });

        if (!existingFeed.exists()) {
          batch.set(doc(db, 'publicFeed', s.id), {
            orderId: s.id,
            orderNumber: s.orderNumber,
            serviceName: s.serviceName,
            weightKg: s.weightKg,
            status: s.targetStatus,
            estimatedCompletion,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        createdCount++;
      } else if (!existingFeed.exists()) {
        batch.set(doc(db, 'publicFeed', s.id), {
          orderId: s.id,
          orderNumber: s.orderNumber,
          serviceName: s.serviceName,
          weightKg: s.weightKg,
          status: s.targetStatus,
          estimatedCompletion,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdCount++;
      }
    }

    if (createdCount > 0) {
      await batch.commit();
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'orders/samples');
  }
}

async function queryLimitOne(colName: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, colName), limit(1)));
  return !snap.empty;
}
