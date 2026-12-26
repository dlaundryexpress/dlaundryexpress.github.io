import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  Customer,
  formatRupiah,
  LaundryService,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  WORKFLOW_STEPS,
} from '../types/laundry';

interface OrderFormModalProps {
  open: boolean;
  editingOrder: Order | null;
  customers: Customer[];
  services: LaundryService[];
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}

function toDatetimeLocalValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16);
  }
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function OrderFormModal({
  open,
  editingOrder,
  customers,
  services,
  onClose,
  onSubmit,
}: OrderFormModalProps) {
  const activeServices = services.filter((s) => s.active);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [saveNewCustomer, setSaveNewCustomer] = useState(true);
  const [serviceId, setServiceId] = useState('');
  const [weightKg, setWeightKg] = useState<string>('3');
  const [items, setItems] = useState<OrderItem[]>([
    { name: 'Mixed Clothes', qty: 1, unit: 'package' },
  ]);
  const [totalPrice, setTotalPrice] = useState<string>('24000');
  const [manualPriceEdited, setManualPriceEdited] = useState(false);
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [estimatedLocal, setEstimatedLocal] = useState(toDatetimeLocalValue());
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<OrderStatus>('received');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingOrder) {
      setSelectedCustomerId(editingOrder.customerId || '');
      setCustomerName(editingOrder.customerName);
      setCustomerPhone(editingOrder.customerPhone);
      setSaveNewCustomer(false);
      setServiceId(editingOrder.serviceId);
      setWeightKg(String(editingOrder.weightKg));
      setItems(
        editingOrder.items.length > 0
          ? editingOrder.items
          : [{ name: 'Mixed Clothes', qty: 1, unit: 'package' }]
      );
      setTotalPrice(String(editingOrder.totalPrice));
      setManualPriceEdited(true);
      setPaidAmount(String(editingOrder.paidAmount));
      setPaymentMethod(editingOrder.paymentMethod);
      setEstimatedLocal(toDatetimeLocalValue(editingOrder.estimatedCompletion));
      setNotes(editingOrder.notes || '');
      setStatus(editingOrder.status);
    } else {
      const firstSrv = activeServices[0] || services[0];
      setSelectedCustomerId('');
      setCustomerName('');
      setCustomerPhone('');
      setSaveNewCustomer(true);
      setServiceId(firstSrv?.id || 'srv_custom');
      setWeightKg('3');
      setItems([{ name: 'Daily Clothes', qty: 15, unit: 'pcs' }]);
      setManualPriceEdited(false);
      const initialTotal = firstSrv ? Math.round(firstSrv.pricePerUnit * 3) : 24000;
      setTotalPrice(String(initialTotal));
      setPaidAmount(String(initialTotal));
      setPaymentMethod('Tunai');
      const estHours = firstSrv?.estimatedHours || 24;
      setEstimatedLocal(
        toDatetimeLocalValue(new Date(Date.now() + estHours * 3600 * 1000).toISOString())
      );
      setNotes('');
      setStatus('received');
    }
  }, [open, editingOrder]);

  const selectedService =
    services.find((s) => s.id === serviceId) || activeServices[0] || services[0];

  useEffect(() => {
    if (!open || editingOrder || manualPriceEdited || !selectedService) return;
    const w = Number(weightKg) || 0;
    const qtyBasis =
      selectedService.unit === 'kg'
        ? w
        : items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0) || w;
    const computed = Math.max(0, Math.round(selectedService.pricePerUnit * qtyBasis));
    setTotalPrice(String(computed));
  }, [weightKg, serviceId, items, manualPriceEdited, open, editingOrder, selectedService]);

  if (!open) return null;

  const numericTotal = Math.max(0, Math.round(Number(totalPrice) || 0));
  const numericPaid = Math.min(
    numericTotal,
    Math.max(0, Math.round(Number(paidAmount) || 0))
  );
  const remainingBalance = Math.max(0, numericTotal - numericPaid);

  const handleSelectCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
      setSaveNewCustomer(false);
    }
  };

  const handleServiceChange = (nextServiceId: string) => {
    setServiceId(nextServiceId);
    setManualPriceEdited(false);
    const srv = services.find((s) => s.id === nextServiceId);
    if (srv && !editingOrder) {
      setEstimatedLocal(
        toDatetimeLocalValue(
          new Date(Date.now() + srv.estimatedHours * 3600 * 1000).toISOString()
        )
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (customerName.trim().length < 1) {
      setFormError('Customer name is required.');
      return;
    }
    if (customerPhone.trim().length < 5) {
      setFormError('Customer phone number must be at least 5 characters.');
      return;
    }
    if (items.every((i) => !i.name.trim())) {
      setFormError('Please add at least one laundry item.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        customerId: selectedCustomerId || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items: items.filter((i) => i.name.trim().length > 0),
        weightKg: Math.max(0, Number(weightKg) || 0),
        serviceId: selectedService?.id || serviceId || 'srv_custom',
        serviceName: selectedService?.name || 'Regular Service',
        totalPrice: numericTotal,
        paidAmount: numericPaid,
        paymentMethod: numericPaid === 0 ? 'Belum Bayar' : paymentMethod,
        estimatedCompletion: new Date(estimatedLocal).toISOString(),
        notes: notes.trim() || undefined,
        status,
        saveNewCustomer: !editingOrder && !selectedCustomerId && saveNewCustomer,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save order.'
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-xl my-6 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingOrder
                ? `Edit Order ${editingOrder.orderNumber}`
                : 'Create New Laundry Order'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter customer details, service, weight, and payment to generate a QR receipt.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order form"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
              {formError}
            </div>
          )}

          {/* Customer Info */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Customer Information
              </h4>
              {!editingOrder && customers.length > 0 && (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="text-xs border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">-- Select Saved Customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Example: Dewi Lestari"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone / WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={30}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
            {!editingOrder && !selectedCustomerId && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveNewCustomer}
                  onChange={(e) => setSaveNewCustomer(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
                />
                Automatically save to customer directory
              </label>
            )}
          </div>

          {/* Service & Weight */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Service Type *
              </label>
              <select
                value={serviceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                className={inputClass}
              >
                {services.length === 0 ? (
                  <option value="srv_custom">Regular Full Service</option>
                ) : (
                  services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} — {formatRupiah(srv.pricePerUnit)}/{srv.unit}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Total Weight (kg) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10000"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          {/* Laundry Items */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Laundry Items Breakdown
              </h4>
              <button
                type="button"
                onClick={() =>
                  setItems([...items, { name: '', qty: 1, unit: 'pcs' }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:text-sky-900 dark:hover:text-sky-300"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Item name (e.g., Shirts, Pants)"
                    value={item.name}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setItems(next);
                    }}
                    className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = {
                        ...next[idx],
                        qty: Number(e.target.value) || 0,
                      };
                      setItems(next);
                    }}
                    className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <select
                    value={item.unit}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...next[idx], unit: e.target.value };
                      setItems(next);
                    }}
                    className="w-28 px-2 py-1.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                    <option value="paket">package</option>
                    <option value="pasang">pair</option>
                  </select>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Payment & Schedule */}
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Total Price (IDR) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={totalPrice}
                  onChange={(e) => {
                    setManualPriceEdited(true);
                    setTotalPrice(e.target.value);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Amount Paid (IDR)
                  </label>
                  <button
                    type="button"
                    onClick={() => setPaidAmount(String(numericTotal))}
                    className="text-[11px] font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    Paid in Full
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  max={numericTotal}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className={inputClass}
                >
                  <option value="Tunai">Cash</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Transfer">Bank Transfer</option>
                  <option value="Belum Bayar">Unpaid</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Automatic Remaining Balance:
              </span>
              <span
                className={`font-mono font-semibold tabular-nums text-sm ${
                  remainingBalance > 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {remainingBalance === 0
                  ? 'Rp 0 (Paid)'
                  : formatRupiah(remainingBalance)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Estimated Completion *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={estimatedLocal}
                  onChange={(e) => setEstimatedLocal(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              {editingOrder && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Order Status (Admin)
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className={inputClass}
                  >
                    {WORKFLOW_STEPS.map((step) => (
                      <option key={step.status} value={step.status}>
                        {step.stepNumber}. {step.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Special Notes (Optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Example: Do not use bleach, iron on low heat"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors"
            >
              {saving
                ? 'Saving...'
                : editingOrder
                ? 'Save Changes'
                : 'Save & Create QR Receipt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
