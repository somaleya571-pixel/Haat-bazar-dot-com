import React, { useEffect, useMemo, useState } from 'react';
import { useShop } from '../../context/ShopContext';
import { CustomerInfo } from '../../types';
import {
  Settings as SettingsIcon,
  CreditCard,
  Phone,
  MapPin,
  ShieldCheck,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Users,
  Search,
  Eye,
  Ban,
  Trash2,
  UserCheck,
  UserX,
  X,
  Calendar,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { FormFooter } from '../../components/FormFooter';
import { filterOrdersForCustomer } from '../../utils/customerSync';
import { formatCurrency, formatLocalizedNumber } from '../../utils/pricing';

const SettingsCustomerAvatar: React.FC<{
  avatar?: string;
  name?: string;
  sizeClass?: string;
  textClass?: string;
}> = ({ avatar, name, sizeClass = 'w-11 h-11', textClass = 'text-xs' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatar]);

  const initials = useMemo(() => {
    const clean = (name || '').trim();
    if (!clean) return 'HB';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }, [name]);

  if (avatar && !imgError) {
    return (
      <img
        src={avatar}
        alt={name || 'Customer'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 dark:border-[#27392c] bg-emerald-50 dark:bg-emerald-950/50 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#006B35] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center font-bold ${textClass} shrink-0`}
    >
      {initials}
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const {
    paymentSettings,
    updatePaymentSettings,
    officialContact,
    updateOfficialContact,
    orders,
    updateOrderPaymentStatus,
    customersList,
    activateCustomer,
    suspendCustomer,
    cancelCustomer,
    deleteCustomer,
    adminLanguage,
    showToast,
  } = useShop();

  const isBn = adminLanguage === 'bn';

  // Local state for payment settings
  const [bKashEnabled, setBKashEnabled] = useState(paymentSettings.bKashEnabled);
  const [bKashNumber, setBKashNumber] = useState(paymentSettings.bKashNumber);
  const [bKashType, setBKashType] = useState(paymentSettings.bKashType);
  const [bKashInstructions, setBKashInstructions] = useState(paymentSettings.bKashInstructions);

  const [nagadEnabled, setNagadEnabled] = useState(paymentSettings.nagadEnabled);
  const [nagadNumber, setNagadNumber] = useState(paymentSettings.nagadNumber);
  const [nagadType, setNagadType] = useState(paymentSettings.nagadType);
  const [nagadInstructions, setNagadInstructions] = useState(paymentSettings.nagadInstructions);

  const [codEnabled, setCodEnabled] = useState(paymentSettings.codEnabled);

  const isPaymentDirty =
    bKashEnabled !== paymentSettings.bKashEnabled ||
    bKashNumber !== paymentSettings.bKashNumber ||
    bKashType !== paymentSettings.bKashType ||
    bKashInstructions !== paymentSettings.bKashInstructions ||
    nagadEnabled !== paymentSettings.nagadEnabled ||
    nagadNumber !== paymentSettings.nagadNumber ||
    nagadType !== paymentSettings.nagadType ||
    nagadInstructions !== paymentSettings.nagadInstructions ||
    codEnabled !== paymentSettings.codEnabled;

  const handleClearPaymentSettings = () => {
    setBKashEnabled(paymentSettings.bKashEnabled);
    setBKashNumber(paymentSettings.bKashNumber);
    setBKashType(paymentSettings.bKashType);
    setBKashInstructions(paymentSettings.bKashInstructions);
    setNagadEnabled(paymentSettings.nagadEnabled);
    setNagadNumber(paymentSettings.nagadNumber);
    setNagadType(paymentSettings.nagadType);
    setNagadInstructions(paymentSettings.nagadInstructions);
    setCodEnabled(paymentSettings.codEnabled);
    showToast('পেমেন্ট সেটিংস পূর্বাবস্থায় রিসেট করা হয়েছে');
  };

  // Local state for contact settings
  const [hotline, setHotline] = useState(officialContact.hotline);
  const [phone, setPhone] = useState(officialContact.phone);
  const [gmail, setGmail] = useState(officialContact.gmail);
  const [email, setEmail] = useState(officialContact.email);
  const [supportHours, setSupportHours] = useState(officialContact.supportHours);
  const [officeAddress, setOfficeAddress] = useState(officialContact.officeAddress);

  const isContactDirty =
    hotline !== officialContact.hotline ||
    phone !== officialContact.phone ||
    gmail !== officialContact.gmail ||
    email !== officialContact.email ||
    supportHours !== officialContact.supportHours ||
    officeAddress !== officialContact.officeAddress;

  const handleClearContactSettings = () => {
    setHotline(officialContact.hotline);
    setPhone(officialContact.phone);
    setGmail(officialContact.gmail);
    setEmail(officialContact.email);
    setSupportHours(officialContact.supportHours);
    setOfficeAddress(officialContact.officeAddress);
    showToast('যোগাযোগ সেটিংস পূর্বাবস্থায় রিসেট করা হয়েছে');
  };

  // Tabs
  const [activeTab, setActiveTab] = useState<'payments' | 'verification' | 'contact' | 'customers'>('payments');

  // Customer directory inside Settings
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'Active' | 'Suspended' | 'Cancelled'>('all');
  const [viewingCustomer, setViewingCustomer] = useState<CustomerInfo | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<CustomerInfo | null>(null);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);

  const liveViewingCustomer = useMemo(() => {
    if (!viewingCustomer) return null;
    return (
      customersList.find(
        (c) =>
          (viewingCustomer.id && c.id === viewingCustomer.id) ||
          (viewingCustomer.phone && c.phone === viewingCustomer.phone)
      ) || null
    );
  }, [customersList, viewingCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customersList.filter((c) => {
      const matchesQuery =
        !q ||
        (c.id || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.division || '').toLowerCase().includes(q) ||
        (c.district || '').toLowerCase().includes(q) ||
        (c.upazila || '').toLowerCase().includes(q) ||
        (c.thana || '').toLowerCase().includes(q) ||
        (c.village || '').toLowerCase().includes(q) ||
        (c.addressDetails || '').toLowerCase().includes(q) ||
        (c.manualAddress || '').toLowerCase().includes(q);
      const matchesStatus =
        customerStatusFilter === 'all' || (c.status || 'Active') === customerStatusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [customersList, customerSearch, customerStatusFilter]);

  const activeCustomerCount = customersList.filter((c) => (c.status || 'Active') === 'Active').length;
  const disabledCustomerCount = customersList.filter((c) => c.status === 'Suspended').length;
  const cancelledCustomerCount = customersList.filter((c) => c.status === 'Cancelled').length;

  const confirmDeleteCustomerAction = async () => {
    if (!customerToDelete || isDeletingCustomer) return;
    setIsDeletingCustomer(true);
    try {
      await deleteCustomer(customerToDelete.id || 'CUST-001');
      if (viewingCustomer?.id === customerToDelete.id) {
        setViewingCustomer(null);
      }
      setCustomerToDelete(null);
    } finally {
      setIsDeletingCustomer(false);
    }
  };

  // Pending payments list
  const pendingPayments = orders.filter(
    (o) => (o.paymentMethod === 'bKash' || o.paymentMethod === 'Nagad') && o.paymentStatus === 'Pending Verification'
  );

  const handleSavePaymentSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updatePaymentSettings({
      bKashEnabled,
      bKashNumber,
      bKashType,
      bKashInstructions,
      nagadEnabled,
      nagadNumber,
      nagadType,
      nagadInstructions,
      codEnabled,
    });
    showToast('Payment gateway configurations saved successfully!');
  };

  const handleSaveContactSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateOfficialContact({
      hotline,
      phone,
      gmail,
      email,
      supportHours,
      officeAddress,
    });
    showToast('Official store contact details updated!');
  };

  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm transition-colors">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17231B] dark:text-slate-100 flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-[#006B35] dark:text-emerald-400" />
            <span>
              {isBn ? 'সিস্টেম, পেমেন্ট ও গ্রাহক সেটিংস' : 'System, Payment & Customer Settings'}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            {isBn
              ? 'পেমেন্ট গেটওয়ে, যোগাযোগ তথ্য এবং কাস্টমারদের সকল প্রোফাইল ছবি ও অ্যাকাউন্ট নিয়ন্ত্রণ করুন।'
              : 'Configure payment accounts, store contact details, and live customer account profiles.'}
          </p>
        </div>
        {pendingPayments.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60 rounded-xl text-xs font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            {formatLocalizedNumber(pendingPayments.length, adminLanguage)}{' '}
            {isBn ? 'টি পেমেন্ট যাচাই অপেক্ষমাণ' : 'Pending Prepayment Verifications'}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#27392c] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'payments'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>{isBn ? 'বিকাশ / নগদ / COD' : 'bKash / Nagad / COD'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('verification')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'verification'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            {isBn
              ? `পেমেন্ট ভেরিফিকেশন (${formatLocalizedNumber(pendingPayments.length, adminLanguage)})`
              : `Payment Verification (${formatLocalizedNumber(pendingPayments.length, adminLanguage)})`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('contact')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'contact'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <Phone className="w-4 h-4" />
          <span>{isBn ? 'অফিশিয়াল যোগাযোগ' : 'Official Contact'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('customers')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'customers'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            {isBn
              ? `গ্রাহক তথ্য ও অ্যাকাউন্ট (${formatLocalizedNumber(customersList.length, adminLanguage)})`
              : `Customer Accounts (${formatLocalizedNumber(customersList.length, adminLanguage)})`}
          </span>
        </button>
      </div>

      {/* Tab 1: Payment Method Configurations */}
      {activeTab === 'payments' && (
        <form onSubmit={handleSavePaymentSettings} className="space-y-6">
          {/* bKash Section */}
          <div className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-800/60 flex items-center justify-center font-bold text-pink-700 dark:text-pink-300 text-sm">
                  bKash
                </div>
                <div>
                  <h3 className="font-bold text-[#17231B] dark:text-slate-100 text-base">bKash Mobile Banking</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Configure bKash Merchant or Personal send money numbers</p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {bKashEnabled ? 'Active' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={bKashEnabled}
                  onChange={(e) => setBKashEnabled(e.target.checked)}
                  className="w-5 h-5 accent-[#006B35] rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">bKash Account Number</label>
                <input
                  type="text"
                  value={bKashNumber}
                  onChange={(e) => setBKashNumber(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Account Category</label>
                <select
                  value={bKashType}
                  onChange={(e) => setBKashType(e.target.value as 'Merchant' | 'Personal')}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] rounded-lg text-sm bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                >
                  <option value="Merchant">Merchant (Payment Option)</option>
                  <option value="Personal">Personal (Send Money Option)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Payment Instructions to Buyer</label>
              <textarea
                rows={2}
                value={bKashInstructions}
                onChange={(e) => setBKashInstructions(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
          </div>

          {/* Nagad Section */}
          <div className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/60 flex items-center justify-center font-bold text-orange-700 dark:text-orange-300 text-sm">
                  Nagad
                </div>
                <div>
                  <h3 className="font-bold text-[#17231B] dark:text-slate-100 text-base">Nagad Payment Gateway</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Configure Nagad Merchant or Personal send money numbers</p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {nagadEnabled ? 'Active' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={nagadEnabled}
                  onChange={(e) => setNagadEnabled(e.target.checked)}
                  className="w-5 h-5 accent-[#006B35] rounded"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nagad Account Number</label>
                <input
                  type="text"
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  placeholder="018XXXXXXXX"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Account Category</label>
                <select
                  value={nagadType}
                  onChange={(e) => setNagadType(e.target.value as 'Merchant' | 'Personal')}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] rounded-lg text-sm bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                >
                  <option value="Merchant">Merchant (Payment Option)</option>
                  <option value="Personal">Personal (Send Money Option)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Payment Instructions to Buyer</label>
              <textarea
                rows={2}
                value={nagadInstructions}
                onChange={(e) => setNagadInstructions(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
          </div>

          {/* Cash On Delivery Policy */}
          <div className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center font-bold text-[#006B35] dark:text-emerald-300 text-sm">
                  COD
                </div>
                <div>
                  <h3 className="font-bold text-[#17231B] dark:text-slate-100 text-base">Cash On Delivery (ক্যাশ অন ডেলিভারি)</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Allow customers across all 64 districts to pay courier on doorstep</p>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {codEnabled ? 'Active' : 'Disabled'}
                </span>
                <input
                  type="checkbox"
                  checked={codEnabled}
                  onChange={(e) => setCodEnabled(e.target.checked)}
                  className="w-5 h-5 accent-[#006B35] rounded"
                />
              </label>
            </div>
          </div>

          <FormFooter
            onClear={handleClearPaymentSettings}
            isDirty={isPaymentDirty}
            saveText="পেমেন্ট সেটিংস সংরক্ষণ করুন (Save)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}

      {/* Tab 2: Verification Queue */}
      {activeTab === 'verification' && (
        <div className="bg-white dark:bg-[#141f17] rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-[#27392c] bg-slate-50 dark:bg-[#1a271e]">
            <h2 className="font-bold text-[#17231B] dark:text-slate-100 text-base">
              Customer Digital Payment Submissions ({formatLocalizedNumber(pendingPayments.length, adminLanguage)})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verify Transaction IDs (TrxID) submitted during bKash or Nagad checkout before approving orders.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-[#1a271e] border-b border-slate-200 dark:border-[#27392c] text-xs text-[#64748B] dark:text-slate-400 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Order ID</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Method</th>
                  <th className="py-3 px-4 font-semibold">Amount</th>
                  <th className="py-3 px-4 font-semibold">Sender Mobile</th>
                  <th className="py-3 px-4 font-semibold">Transaction ID (TrxID)</th>
                  <th className="py-3 px-4 font-semibold text-right">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#27392c]">
                {pendingPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500">
                      No pending digital payments to verify right now.
                    </td>
                  </tr>
                ) : (
                  pendingPayments.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-[#1a271e]">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#006B35] dark:text-emerald-400 text-xs">
                        {order.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#17231B] dark:text-slate-100 block">{order.customer.name}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{order.customer.phone}</span>
                      </td>
                      <td className="py-3.5 px-4 uppercase font-bold text-xs">
                        <span className={`px-2 py-0.5 rounded-full ${order.paymentMethod === 'bKash' ? 'bg-pink-100 text-pink-800' : 'bg-orange-100 text-orange-800'}`}>
                          {order.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(order.totalAmount, adminLanguage)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {order.bKashNumber || order.customer.phone}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-xs text-purple-700 dark:text-purple-300 bg-purple-50/50 dark:bg-purple-950/30">
                        {order.trxId || 'None'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => updateOrderPaymentStatus(order.id, 'Paid (Verified)')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve Payment
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Official Store Contact */}
      {activeTab === 'contact' && (
        <form onSubmit={handleSaveContactSettings} className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-4">
          <h2 className="font-bold text-[#17231B] dark:text-slate-100 text-base border-b border-slate-100 dark:border-[#27392c] pb-3">
            Haat Bazar Official Contact & Address Details
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Primary Hotline</label>
              <input
                type="text"
                value={hotline}
                onChange={(e) => setHotline(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Official Gmail</label>
              <input
                type="email"
                value={gmail}
                onChange={(e) => setGmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Corporate Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Working / Hotline Hours</label>
              <input
                type="text"
                value={supportHours}
                onChange={(e) => setSupportHours(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Office / Corporate Headquarters Address</label>
            <input
              type="text"
              value={officeAddress}
              onChange={(e) => setOfficeAddress(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          <FormFooter
            onClear={handleClearContactSettings}
            isDirty={isContactDirty}
            saveText="যোগাযোগ তথ্য সংরক্ষণ করুন (Save)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}

      {/* Tab 4: Live Synced Customer Profiles & Account Controls */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          {/* Summary & Filter Bar */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-[#27392c] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#006B35] dark:text-emerald-400" />
                  <span>
                    {isBn
                      ? 'গ্রাহকদের সংযুক্ত সকল তথ্য ও প্রোফাইল ছবি'
                      : 'Synced Customer Profiles, Photos & Account Controls'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isBn
                    ? 'কাস্টমার পেজ থেকে আপলোড করা সকল ছবি ও তথ্য এখানে তাৎক্ষণিকভাবে প্রদর্শিত হয় এবং লগআউট করলে অটোমেটিক রিমুভ হয়।'
                    : 'Customer photos and info added from the storefront sync here automatically and are wiped immediately on customer logout.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold shrink-0">
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  {isBn
                    ? `সক্রিয়: ${formatLocalizedNumber(activeCustomerCount, adminLanguage)}`
                    : `Active: ${formatLocalizedNumber(activeCustomerCount, adminLanguage)}`}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                  {isBn
                    ? `ডিজেবল: ${formatLocalizedNumber(disabledCustomerCount, adminLanguage)}`
                    : `Disabled: ${formatLocalizedNumber(disabledCustomerCount, adminLanguage)}`}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                  {isBn
                    ? `ক্যানসেল: ${formatLocalizedNumber(cancelledCustomerCount, adminLanguage)}`
                    : `Cancelled: ${formatLocalizedNumber(cancelledCustomerCount, adminLanguage)}`}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs pt-2 border-t border-slate-100 dark:border-[#27392c]">
              <div className="relative w-full sm:w-80">
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={
                    isBn
                      ? 'নাম, আইডি, ফোন, ইমেইল বা ঠিকানা দিয়ে খুঁজুন...'
                      : 'Search by name, ID, phone, email, or address...'
                  }
                  className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 dark:border-[#27392c] bg-slate-50 dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 outline-hidden focus:border-[#006B35]"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>

              <select
                value={customerStatusFilter}
                onChange={(e) =>
                  setCustomerStatusFilter(e.target.value as 'all' | 'Active' | 'Suspended' | 'Cancelled')
                }
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] font-bold text-slate-700 dark:text-slate-200 outline-hidden cursor-pointer"
              >
                <option value="all">
                  {isBn
                    ? `সকল অ্যাকাউন্ট (${formatLocalizedNumber(customersList.length, adminLanguage)})`
                    : `All Accounts (${formatLocalizedNumber(customersList.length, adminLanguage)})`}
                </option>
                <option value="Active">{isBn ? 'সক্রিয় (Active)' : 'Active'}</option>
                <option value="Suspended">{isBn ? 'ডিজেবল (Disabled)' : 'Disabled'}</option>
                <option value="Cancelled">{isBn ? 'ক্যানসেল (Cancelled)' : 'Cancelled'}</option>
              </select>
            </div>
          </div>

          {/* Customer List Table */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-[#27392c] shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-[#27392c] text-[11px] font-bold uppercase">
                  <th className="py-3 pr-3">{isBn ? 'গ্রাহক ও ছবি' : 'Customer & Photo'}</th>
                  <th className="py-3 pr-3">{isBn ? 'ফোন ও ইমেইল' : 'Contact'}</th>
                  <th className="py-3 pr-3">{isBn ? 'সম্পূর্ণ ঠিকানা' : 'Full Address'}</th>
                  <th className="py-3 pr-3">{isBn ? 'অর্ডার / ব্যয়' : 'Orders / Spent'}</th>
                  <th className="py-3 pr-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                  <th className="py-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#27392c]">
                {filteredCustomers.map((c) => {
                  const status = c.status || 'Active';
                  const isDisabled = status === 'Suspended';
                  const isCancelled = status === 'Cancelled';
                  const rowOrders = filterOrdersForCustomer(orders, c);
                  const totalSpent = Math.max(
                    c.totalSpent || 0,
                    rowOrders.reduce((s, o) => s + (o.totalAmount || 0), 0)
                  );
                  const totalOrders = Math.max(c.totalOrders || 0, rowOrders.length);
                  const locationStr = [c.village, c.thana, c.upazila, c.district, c.division]
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <tr
                      key={c.id || c.phone || c.email}
                      onClick={() => setViewingCustomer(c)}
                      className="hover:bg-slate-50 dark:hover:bg-[#1a271e] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 pr-3">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <SettingsCustomerAvatar avatar={c.avatar} name={c.name} sizeClass="w-11 h-11" />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                              {c.name || (isBn ? 'সম্মানিত গ্রাহক' : 'Guest Customer')}
                            </p>
                            <p className="font-mono text-[11px] font-semibold text-[#006B35] dark:text-emerald-400">
                              {c.id || 'CUST-001'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-3">
                        <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {c.phone || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[170px]">
                          {c.email || '—'}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 max-w-[230px]">
                        <p className="text-slate-800 dark:text-slate-200 font-medium truncate">
                          {c.manualAddress || c.addressDetails || locationStr || '—'}
                        </p>
                        {(c.manualAddress || c.addressDetails) && locationStr && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {locationStr}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 font-mono tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-slate-100 block">
                          {formatCurrency(totalSpent, adminLanguage)}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {formatLocalizedNumber(totalOrders, adminLanguage)} {isBn ? 'টি অর্ডার' : 'orders'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                            isCancelled
                              ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                              : isDisabled
                                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                                : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                          }`}
                        >
                          {isCancelled ? (
                            <>
                              <XCircle className="w-3 h-3" />
                              <span>{isBn ? 'ক্যানসেল' : 'Cancelled'}</span>
                            </>
                          ) : isDisabled ? (
                            <>
                              <UserX className="w-3 h-3" />
                              <span>{isBn ? 'ডিজেবল' : 'Disabled'}</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3 h-3" />
                              <span>{isBn ? 'সক্রিয়' : 'Active'}</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                          <button
                            type="button"
                            onClick={() => setViewingCustomer(c)}
                            className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#006B35] dark:text-emerald-300 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isBn ? 'দেখুন' : 'View'}</span>
                          </button>

                          {(isDisabled || isCancelled) && (
                            <button
                              type="button"
                              onClick={() => activateCustomer(c.id || 'CUST-001')}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>{isBn ? 'সক্রিয়' : 'Enable'}</span>
                            </button>
                          )}

                          {!isDisabled && (
                            <button
                              type="button"
                              onClick={() => suspendCustomer(c.id || 'CUST-001')}
                              className="px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{isBn ? 'ডিজেবল' : 'Disable'}</span>
                            </button>
                          )}

                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => cancelCustomer(c.id || 'CUST-001')}
                              className="px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-800/60 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isBn ? 'ক্যানসেল' : 'Cancel'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setCustomerToDelete(c)}
                            className="p-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 rounded-xl cursor-pointer"
                            title={isBn ? 'পার্মানেন্ট ডিলিট' : 'Permanently Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400 italic">
                      {isBn ? 'কোনো গ্রাহক তথ্য পাওয়া যায়নি।' : 'No customer profiles found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customer Details Modal inside Settings */}
      {liveViewingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setViewingCustomer(null)}
        >
          <div
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4 text-xs max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-[#27392c] pb-4">
              <div className="flex items-center gap-4 min-w-0">
                <SettingsCustomerAvatar
                  avatar={liveViewingCustomer.avatar}
                  name={liveViewingCustomer.name}
                  sizeClass="w-16 h-16"
                  textClass="text-base"
                />
                <div className="min-w-0 space-y-1">
                  <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 truncate">
                    {liveViewingCustomer.name || (isBn ? 'সম্মানিত গ্রাহক' : 'Guest Customer')}
                  </h3>
                  <p className="font-mono font-bold text-[#006B35] dark:text-emerald-400">
                    {liveViewingCustomer.id || 'CUST-001'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{liveViewingCustomer.joinedDate || 'N/A'}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1a271e] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] space-y-1.5">
                <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#006B35]" />
                  <span>{isBn ? 'যোগাযোগ' : 'Contact'}</span>
                </p>
                <p className="font-mono text-slate-800 dark:text-slate-200">{liveViewingCustomer.phone || '—'}</p>
                <p className="text-slate-600 dark:text-slate-300 break-all">{liveViewingCustomer.email || '—'}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] space-y-1.5">
                <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#006B35]" />
                  <span>{isBn ? 'ডেলিভারি ঠিকানা' : 'Delivery Address'}</span>
                </p>
                <p className="text-slate-800 dark:text-slate-200 font-semibold">
                  {liveViewingCustomer.manualAddress || liveViewingCustomer.addressDetails || '—'}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  {[
                    liveViewingCustomer.village,
                    liveViewingCustomer.thana,
                    liveViewingCustomer.upazila,
                    liveViewingCustomer.district,
                    liveViewingCustomer.division,
                  ]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 text-[11px]">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#006B35]" />
                  <span>{isBn ? 'মোট অর্ডার' : 'Orders'}</span>
                </span>
                <p className="font-bold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatLocalizedNumber(
                    Math.max(
                      liveViewingCustomer.totalOrders || 0,
                      filterOrdersForCustomer(orders, liveViewingCustomer).length
                    ),
                    adminLanguage
                  )}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 text-[11px]">
                  <Wallet className="w-3.5 h-3.5 text-[#006B35]" />
                  <span>{isBn ? 'মোট ব্যয়' : 'Total Spent'}</span>
                </span>
                <p className="font-bold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatCurrency(
                    Math.max(
                      liveViewingCustomer.totalSpent || 0,
                      filterOrdersForCustomer(orders, liveViewingCustomer).reduce(
                        (s, o) => s + (o.totalAmount || 0),
                        0
                      )
                    ),
                    adminLanguage
                  )}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-[#27392c] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(liveViewingCustomer.status === 'Suspended' ||
                  liveViewingCustomer.status === 'Cancelled') && (
                  <button
                    type="button"
                    onClick={() => activateCustomer(liveViewingCustomer.id || 'CUST-001')}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isBn ? 'সক্রিয়' : 'Enable'}</span>
                  </button>
                )}
                {liveViewingCustomer.status !== 'Suspended' && (
                  <button
                    type="button"
                    onClick={() => suspendCustomer(liveViewingCustomer.id || 'CUST-001')}
                    className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isBn ? 'ডিজেবল' : 'Disable'}</span>
                  </button>
                )}
                {liveViewingCustomer.status !== 'Cancelled' && (
                  <button
                    type="button"
                    onClick={() => cancelCustomer(liveViewingCustomer.id || 'CUST-001')}
                    className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{isBn ? 'ক্যানসেল' : 'Cancel'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCustomerToDelete(liveViewingCustomer)}
                  className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isBn ? 'পার্মানেন্ট ডিলিট' : 'Delete Permanently'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                className="px-4 py-2 bg-slate-200 dark:bg-[#1a271e] text-slate-800 dark:text-slate-100 rounded-xl font-bold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {customerToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => !isDeletingCustomer && setCustomerToDelete(null)}
        >
          <div
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  {isBn
                    ? 'অ্যাকাউন্ট পার্মানেন্ট ডিলিট করবেন?'
                    : 'Permanently delete account?'}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
                  {customerToDelete.name} ({customerToDelete.phone})
                </p>
              </div>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {isBn
                ? 'এই গ্রাহকের প্রোফাইল ছবি, আইডি, অর্ডার এবং সমস্ত ব্যক্তিগত তথ্য প্রতিটি ডাটাবেজ ও সার্ভার থেকে চিরতরে মুছে যাবে।'
                : 'This will permanently erase the customer photo, ID, orders, and all profile records from every server and database.'}
            </p>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-[#27392c]">
              <button
                type="button"
                disabled={isDeletingCustomer}
                onClick={() => setCustomerToDelete(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-[#1a271e] text-slate-700 dark:text-slate-200 rounded-xl font-bold cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeletingCustomer}
                onClick={confirmDeleteCustomerAction}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isDeletingCustomer
                    ? isBn
                      ? 'মুছে ফেলা হচ্ছে...'
                      : 'Deleting...'
                    : isBn
                      ? 'হ্যাঁ, পার্মানেন্ট ডিলিট'
                      : 'Yes, Delete Permanently'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
