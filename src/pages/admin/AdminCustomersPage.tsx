import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Search,
  Eye,
  Ban,
  CheckCircle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  X,
  AlertTriangle,
  Trash2,
  UserX,
  UserCheck,
  ShoppingBag,
  Wallet,
  Clock,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { CustomerInfo } from '../../types';
import {
  filterOrdersForCustomer,
  filterTicketsForCustomer,
} from '../../utils/customerSync';
import { formatCurrency, formatLocalizedNumber } from '../../utils/pricing';

const CustomerAvatar: React.FC<{
  avatar?: string;
  name?: string;
  sizeClass?: string;
  textClass?: string;
}> = ({ avatar, name, sizeClass = 'w-10 h-10', textClass = 'text-xs' }) => {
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

export const AdminCustomersPage: React.FC = () => {
  const {
    customersList,
    suspendCustomer,
    cancelCustomer,
    activateCustomer,
    deleteCustomer,
    orders,
    tickets,
    adminLanguage,
  } = useShop();

  const isBn = adminLanguage === 'bn';
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Suspended' | 'Cancelled'>('all');
  const [viewingCustomer, setViewingCustomer] = useState<CustomerInfo | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<CustomerInfo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Keep modal data synchronized in real time when customersList updates
  const liveCustomer = useMemo(() => {
    if (!viewingCustomer) return null;
    return (
      customersList.find(
        (c) =>
          (viewingCustomer.id && c.id === viewingCustomer.id) ||
          (viewingCustomer.phone && c.phone === viewingCustomer.phone)
      ) || null
    );
  }, [customersList, viewingCustomer]);

  const customerOrders = useMemo(() => {
    if (!liveCustomer) return [];
    return filterOrdersForCustomer(orders, liveCustomer);
  }, [orders, liveCustomer]);

  const customerTickets = useMemo(() => {
    if (!liveCustomer) return [];
    return filterTicketsForCustomer(tickets, liveCustomer);
  }, [tickets, liveCustomer]);

  const filteredCustomers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return customersList.filter((c) => {
      const matchesSearch =
        !query ||
        (c.id || '').toLowerCase().includes(query) ||
        (c.name || '').toLowerCase().includes(query) ||
        (c.phone || '').toLowerCase().includes(query) ||
        (c.email || '').toLowerCase().includes(query) ||
        (c.division || '').toLowerCase().includes(query) ||
        (c.district || '').toLowerCase().includes(query) ||
        (c.upazila || '').toLowerCase().includes(query) ||
        (c.thana || '').toLowerCase().includes(query) ||
        (c.village || '').toLowerCase().includes(query) ||
        (c.addressDetails || '').toLowerCase().includes(query) ||
        (c.manualAddress || '').toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'all' || (c.status || 'Active') === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [customersList, searchTerm, statusFilter]);

  const handleActivate = (c: CustomerInfo) => {
    const id = c.id || 'CUST-001';
    activateCustomer(id);
    if (viewingCustomer && viewingCustomer.id === c.id) {
      setViewingCustomer({ ...viewingCustomer, status: 'Active' });
    }
  };

  const handleSuspend = (c: CustomerInfo) => {
    const id = c.id || 'CUST-001';
    suspendCustomer(id);
    if (viewingCustomer && viewingCustomer.id === c.id) {
      setViewingCustomer({ ...viewingCustomer, status: 'Suspended' });
    }
  };

  const handleCancel = (c: CustomerInfo) => {
    const id = c.id || 'CUST-001';
    cancelCustomer(id);
    if (viewingCustomer && viewingCustomer.id === c.id) {
      setViewingCustomer({ ...viewingCustomer, status: 'Cancelled' });
    }
  };

  const confirmDeleteAction = async () => {
    if (!customerToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteCustomer(customerToDelete.id || 'CUST-001');
      if (viewingCustomer?.id === customerToDelete.id) {
        setViewingCustomer(null);
      }
      setCustomerToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const activeCount = customersList.filter((c) => (c.status || 'Active') === 'Active').length;
  const suspendedCount = customersList.filter((c) => c.status === 'Suspended').length;
  const cancelledCount = customersList.filter((c) => c.status === 'Cancelled').length;

  return (
    <div className="space-y-5 pb-12 viewport-padding-safe">
      {/* 1. HEADER */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-[#006B35] dark:text-emerald-400" />
            <span>
              {isBn
                ? 'গ্রাহক ডাটাবেস ও প্রোফাইল নিয়ন্ত্রণ'
                : 'Customer Directory & Profile Control'}
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isBn
              ? 'যেকোনো গ্রাহকের ওপর ক্লিক করে প্রোফাইল ছবি, ঠিকানা, অর্ডার ও স্ট্যাটাস বিস্তারিত দেখুন'
              : 'Click any customer row to view their full profile details, profile picture, orders, and controls'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-300 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 tabular-nums">
            {isBn
              ? `সক্রিয়: ${formatLocalizedNumber(activeCount, adminLanguage)} জন`
              : `Active: ${formatLocalizedNumber(activeCount, adminLanguage)}`}
          </span>
          <span className="text-xs font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/60 tabular-nums">
            {isBn
              ? `ডিজেবল: ${formatLocalizedNumber(suspendedCount, adminLanguage)} জন`
              : `Disabled: ${formatLocalizedNumber(suspendedCount, adminLanguage)}`}
          </span>
          <span className="text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/60 tabular-nums">
            {isBn
              ? `ক্যানসেল: ${formatLocalizedNumber(cancelledCount, adminLanguage)} জন`
              : `Cancelled: ${formatLocalizedNumber(cancelledCount, adminLanguage)}`}
          </span>
        </div>
      </div>

      {/* 2. SEARCH & FILTER */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-4 border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              isBn
                ? 'নাম, আইডি, মোবাইল, জেলা বা ইমেইল দিয়ে খুঁজুন...'
                : 'Search by name, ID, phone, email, or district...'
            }
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 dark:border-[#27392c] focus:border-[#006B35] dark:focus:border-emerald-500 outline-hidden bg-slate-50 dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 dark:text-slate-400 font-bold">
            {isBn ? 'ফিল্টার:' : 'Filter:'}
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Active' | 'Suspended' | 'Cancelled')}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] font-bold text-slate-700 dark:text-slate-200 outline-hidden cursor-pointer"
          >
            <option value="all">
              {isBn
                ? `সকল গ্রাহক (${formatLocalizedNumber(customersList.length, adminLanguage)})`
                : `All Customers (${formatLocalizedNumber(customersList.length, adminLanguage)})`}
            </option>
            <option value="Active">{isBn ? 'সক্রিয় গ্রাহক (Active)' : 'Active Only'}</option>
            <option value="Suspended">{isBn ? 'ডিজেবল একাউন্ট (Disabled)' : 'Disabled Only'}</option>
            <option value="Cancelled">{isBn ? 'ক্যানসেল একাউন্ট (Cancelled)' : 'Cancelled Only'}</option>
          </select>
        </div>
      </div>

      {/* 3. CUSTOMERS TABLE */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-4 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-[#27392c] text-[11px] font-bold uppercase">
                <th className="py-3 pr-3">{isBn ? 'গ্রাহক' : 'Customer'}</th>
                <th className="py-3 pr-3">{isBn ? 'ফোন ও ইমেইল' : 'Contact'}</th>
                <th className="py-3 pr-3">{isBn ? 'ঠিকানা' : 'Location'}</th>
                <th className="py-3 pr-3">{isBn ? 'মোট খরচ' : 'Spent'}</th>
                <th className="py-3 pr-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 text-right">{isBn ? 'নিয়ন্ত্রণ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#27392c]">
              {filteredCustomers.map((c) => {
                const status = c.status || 'Active';
                const isSuspended = status === 'Suspended';
                const isCancelled = status === 'Cancelled';
                const rowOrders = filterOrdersForCustomer(orders, c);
                const computedSpent = Math.max(
                  c.totalSpent || 0,
                  rowOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0)
                );
                const fullLocation = [
                  c.village,
                  c.thana,
                  c.upazila,
                  c.district,
                  c.division,
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <tr
                    key={c.id || c.phone || c.email}
                    onClick={() => setViewingCustomer(c)}
                    className="hover:bg-slate-50 dark:hover:bg-[#1a271e] transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3 min-w-[190px]">
                        <CustomerAvatar avatar={c.avatar} name={c.name} sizeClass="w-11 h-11" />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors truncate">
                            {c.name || (isBn ? 'সম্মানিত গ্রাহক' : 'Guest Customer')}
                          </p>
                          <p className="font-mono text-[11px] font-semibold text-[#006B35] dark:text-emerald-400">
                            {c.id || 'CUST-001'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-3">
                      <p className="font-mono text-slate-700 dark:text-slate-200 font-semibold">
                        {c.phone || '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                        {c.email || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3 text-slate-600 dark:text-slate-300 max-w-[220px]">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {c.manualAddress || c.addressDetails || fullLocation || '—'}
                      </p>
                      {(c.manualAddress || c.addressDetails) && fullLocation && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {fullLocation}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 pr-3 font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(computedSpent, adminLanguage)}
                    </td>
                    <td className="py-3.5 pr-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                          isCancelled
                            ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                            : isSuspended
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                              : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        }`}
                      >
                        {isCancelled ? (
                          <>
                            <XCircle className="w-3 h-3" />
                            <span>{isBn ? 'ক্যানসেল' : 'Cancelled'}</span>
                          </>
                        ) : isSuspended ? (
                          <>
                            <UserX className="w-3 h-3" />
                            <span>{isBn ? 'ডিজেবল' : 'Disabled'}</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3" />
                            <span>{isBn ? 'সক্রিয়' : 'Active'}</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td
                      className="py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                        <button
                          type="button"
                          onClick={() => setViewingCustomer(c)}
                          className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[#006B35] dark:text-emerald-300 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={isBn ? 'প্রোফাইল দেখুন' : 'View Profile'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
                        </button>

                        {(isSuspended || isCancelled) && (
                          <button
                            type="button"
                            onClick={() => handleActivate(c)}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title={isBn ? 'অ্যাকাউন্ট সক্রিয় করুন' : 'Enable Account'}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>{isBn ? 'সক্রিয়' : 'Enable'}</span>
                          </button>
                        )}

                        {!isSuspended && (
                          <button
                            type="button"
                            onClick={() => handleSuspend(c)}
                            className="px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title={isBn ? 'অ্যাকাউন্ট ডিজেবল করুন' : 'Disable Account'}
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ডিজেবল' : 'Disable'}</span>
                          </button>
                        )}

                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={() => handleCancel(c)}
                            className="px-2.5 py-1.5 bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 dark:hover:bg-orange-900/50 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-800/60 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title={isBn ? 'অ্যাকাউন্ট ক্যানসেল করুন' : 'Cancel Account'}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{isBn ? 'ক্যানসেল' : 'Cancel'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setCustomerToDelete(c)}
                          className="p-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 rounded-xl cursor-pointer transition-colors"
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
                  <td
                    colSpan={6}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 italic"
                  >
                    {isBn
                      ? 'কোনো গ্রাহকের তথ্য পাওয়া যায়নি।'
                      : 'No matching customers found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. COMPLETE CUSTOMER PROFILE MODAL WITH PROFILE PICTURE & LIVE SYNCED DETAILS */}
      {liveCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto"
          onClick={() => setViewingCustomer(null)}
        >
          <div
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-5 max-h-[90vh] overflow-y-auto text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header with Profile Picture */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-[#27392c] pb-4">
              <div className="flex items-center gap-4 min-w-0">
                <CustomerAvatar
                  avatar={liveCustomer.avatar}
                  name={liveCustomer.name}
                  sizeClass="w-16 h-16 sm:w-20 sm:h-20"
                  textClass="text-lg"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base sm:text-lg truncate">
                      {liveCustomer.name || (isBn ? 'সম্মানিত গ্রাহক' : 'Guest Customer')}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        liveCustomer.status === 'Cancelled'
                          ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                          : liveCustomer.status === 'Suspended'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                            : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                      }`}
                    >
                      {liveCustomer.status === 'Cancelled'
                        ? isBn
                          ? 'ক্যানসেল (Cancelled)'
                          : 'Cancelled'
                        : liveCustomer.status === 'Suspended'
                          ? isBn
                            ? 'ডিজেবল (Disabled)'
                            : 'Disabled'
                          : isBn
                            ? 'সক্রিয় (Active)'
                            : 'Active'}
                    </span>
                  </div>
                  <p className="font-mono text-xs font-bold text-[#006B35] dark:text-emerald-400">
                    {liveCustomer.id || 'CUST-001'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isBn ? 'যোগদান:' : 'Joined:'}{' '}
                      {liveCustomer.joinedDate || 'N/A'}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1a271e] hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Disabled / Cancelled Notice */}
            {(liveCustomer.status === 'Suspended' || liveCustomer.status === 'Cancelled') && (
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center gap-2 text-rose-800 dark:text-rose-300 text-[11px]">
                {liveCustomer.status === 'Cancelled' ? (
                  <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <Ban className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span>
                  {liveCustomer.status === 'Cancelled'
                    ? isBn
                      ? 'এই অ্যাকাউন্টটি ক্যানসেল (Cancelled) করা হয়েছে। পুনরায় সক্রিয় করতে নিচের বোতামে চাপুন।'
                      : 'This customer account is cancelled. Use Enable below to restore access.'
                    : isBn
                      ? 'এই অ্যাকাউন্টটি বর্তমানে ডিজেবল (Disabled) করা রয়েছে। সক্রিয় করতে নিচের বোতামে চাপুন।'
                      : 'This customer account is currently disabled. Use Enable below to restore access.'}
                </span>
              </div>
            )}

            {/* Account Summary Metrics */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                  <span>{isBn ? 'মোট অর্ডার' : 'Total Orders'}</span>
                </span>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {formatLocalizedNumber(
                    Math.max(liveCustomer.totalOrders || 0, customerOrders.length),
                    adminLanguage
                  )}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                  <span>{isBn ? 'মোট ব্যয়' : 'Total Spent'}</span>
                </span>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {formatCurrency(
                    Math.max(
                      liveCustomer.totalSpent || 0,
                      customerOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0)
                    ),
                    adminLanguage
                  )}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                  <span>{isBn ? 'শেষ অর্ডার' : 'Last Order'}</span>
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-1">
                  {liveCustomer.lastOrderDate || customerOrders[0]?.date || '—'}
                </p>
              </div>
            </div>

            {/* Complete Contact & Saved Delivery Address Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                  <span>{isBn ? 'যোগাযোগ তথ্য' : 'Contact Details'}</span>
                </h4>
                <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{isBn ? 'মোবাইল:' : 'Phone:'}</span>
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {liveCustomer.phone || '—'}
                    </strong>
                  </p>
                  <p className="flex items-center gap-1.5 break-all">
                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{isBn ? 'ইমেইল:' : 'Email:'}</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {liveCustomer.email || '—'}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                  <span>{isBn ? 'সংরক্ষিত ডেলিভারি ঠিকানা' : 'Saved Delivery Address'}</span>
                </h4>
                <div className="space-y-1 text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {liveCustomer.manualAddress || liveCustomer.addressDetails || '—'}
                  </p>
                  {liveCustomer.division && (
                    <p>
                      {isBn ? 'বিভাগ:' : 'Division:'}{' '}
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {liveCustomer.division}
                      </span>
                    </p>
                  )}
                  <p>
                    {[
                      liveCustomer.village
                        ? `${isBn ? 'গ্রাম/রোড' : 'Village'}: ${liveCustomer.village}`
                        : null,
                      liveCustomer.thana
                        ? `${isBn ? 'থানা' : 'Thana'}: ${liveCustomer.thana}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || (isBn ? 'গ্রাম/থানা যুক্ত নেই' : 'Village/Thana not set')}
                  </p>
                  <p>
                    {[
                      liveCustomer.upazila
                        ? `${isBn ? 'উপজেলা' : 'Upazila'}: ${liveCustomer.upazila}`
                        : null,
                      liveCustomer.district
                        ? `${isBn ? 'জেলা' : 'District'}: ${liveCustomer.district}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || (isBn ? 'উপজেলা/জেলা যুক্ত নেই' : 'Upazila/District not set')}
                  </p>
                </div>
              </div>
            </div>

            {/* Customer-Specific Order History */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between">
                <span>{isBn ? 'গ্রাহকের অর্ডার ইতিহাস' : 'Customer Order History'}</span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatLocalizedNumber(customerOrders.length, adminLanguage)} {isBn ? 'টি অর্ডার' : 'orders'}
                </span>
              </h4>
              {customerOrders.length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {customerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-[#006B35] dark:text-emerald-400">
                            {ord.id}
                          </span>
                          <span className="text-slate-400 font-mono text-[10px]">
                            {ord.date}
                          </span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 truncate tabular-nums">
                          {isBn
                            ? `আইটেম: ${formatLocalizedNumber(ord.items.length, adminLanguage)} টি (${ord.paymentMethod})`
                            : `${formatLocalizedNumber(ord.items.length, adminLanguage)} items (${ord.paymentMethod})`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(ord.totalAmount, adminLanguage)}
                        </p>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md inline-block mt-0.5">
                          {ord.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 dark:text-slate-500 italic py-2">
                  {isBn
                    ? 'এই গ্রাহকের এখনও কোনো অর্ডার রেকর্ড নেই।'
                    : 'No orders recorded for this customer yet.'}
                </p>
              )}
            </div>

            {/* Customer-Specific Support Tickets */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#27392c]">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                <span>{isBn ? 'গ্রাহকের অভিযোগ ও টিকিট' : 'Customer Tickets & Complaints'}</span>
              </h4>
              {customerTickets.length > 0 ? (
                <div className="space-y-1.5">
                  {customerTickets.map((t) => (
                    <div
                      key={t.id}
                      className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50"
                    >
                      <div className="flex justify-between font-bold text-slate-900 dark:text-slate-100">
                        <span>{t.subject}</span>
                        <span className="text-amber-700 dark:text-amber-300 text-[10px]">
                          {t.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {t.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 dark:text-slate-500 italic">
                  {isBn ? 'কোনো অভিযোগ রেকর্ড নেই' : 'No support tickets found'}
                </p>
              )}
            </div>

            {/* Profile Action Controls */}
            <div className="pt-4 border-t border-slate-100 dark:border-[#27392c] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {(liveCustomer.status === 'Suspended' || liveCustomer.status === 'Cancelled') && (
                  <button
                    type="button"
                    onClick={() => handleActivate(liveCustomer)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isBn ? 'অ্যাকাউন্ট সক্রিয় করুন' : 'Enable Account'}</span>
                  </button>
                )}

                {liveCustomer.status !== 'Suspended' && (
                  <button
                    type="button"
                    onClick={() => handleSuspend(liveCustomer)}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isBn ? 'ডিজেবল করুন' : 'Disable Account'}</span>
                  </button>
                )}

                {liveCustomer.status !== 'Cancelled' && (
                  <button
                    type="button"
                    onClick={() => handleCancel(liveCustomer)}
                    className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{isBn ? 'ক্যানসেল করুন' : 'Cancel Account'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setCustomerToDelete(liveCustomer)}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isBn ? 'পার্মানেন্ট ডিলিট' : 'Permanently Delete'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                className="px-5 py-2 bg-slate-200 dark:bg-[#1a271e] hover:bg-slate-300 dark:hover:bg-[#233528] rounded-xl font-bold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. PERMANENT CUSTOMER DELETION CONFIRMATION MODAL */}
      {customerToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => setCustomerToDelete(null)}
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
                    ? 'গ্রাহক অ্যাকাউন্ট চিরতরে মুছে ফেলবেন?'
                    : 'Permanently delete customer account?'}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-[11px] font-mono">
                  {customerToDelete.name} ({customerToDelete.phone})
                </p>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {isBn ? (
                <>
                  আপনি কি নিশ্চিত যে গ্রাহক <strong>{customerToDelete.name}</strong>-এর প্রোফাইল
                  ডাটাবেস থেকে স্থায়ীভাবে মুছে ফেলতে চান?
                </>
              ) : (
                <>
                  Are you sure you want to permanently remove{' '}
                  <strong>{customerToDelete.name}</strong> from the customer database?
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-[#27392c]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setCustomerToDelete(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-[#1a271e] hover:bg-slate-200 dark:hover:bg-[#233528] text-slate-700 dark:text-slate-200 rounded-xl font-bold cursor-pointer disabled:opacity-50"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteAction}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isDeleting
                    ? isBn
                      ? 'মুছে ফেলা হচ্ছে...'
                      : 'Deleting...'
                    : isBn
                      ? 'হ্যাঁ, পার্মানেন্ট ডিলিট করুন'
                      : 'Yes, Permanently Delete'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
