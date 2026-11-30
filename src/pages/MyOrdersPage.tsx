import React, { useState, useEffect } from 'react';
import {
  Package,
  Truck,
  RotateCcw,
  Star,
  ExternalLink,
  Clock,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Search,
  XCircle,
  AlertTriangle,
  X,
  Trash2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatLocalizedNumber } from '../utils/pricing';
import { getOrderCancellationStatus } from '../utils/order';
import { Order } from '../types';

export const MyOrdersPage: React.FC = () => {
  const {
    orders,
    navigateTo,
    language,
    cancelCustomerOrder,
    deleteCustomerOrder,
    websiteSettings,
  } = useShop();

  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchId, setSearchId] = useState<string>('');
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('ভুল পণ্য অর্ডার করেছিলাম');
  const [customReason, setCustomReason] = useState<string>('');
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const cancellationHours = websiteSettings.orderCancellationHours ?? 12;

  const tabs = [
    { id: 'all', labelBn: 'সকল অর্ডার', labelEn: 'All Orders' },
    { id: 'Pending', labelBn: 'পেন্ডিং', labelEn: 'Pending' },
    { id: 'Confirmed', labelBn: 'কনফার্মড', labelEn: 'Confirmed' },
    { id: 'Processing', labelBn: 'প্রসেসিং', labelEn: 'Processing' },
    { id: 'Shipped', labelBn: 'শিপড', labelEn: 'Shipped' },
    { id: 'Delivered', labelBn: 'ডেলিভার্ড', labelEn: 'Delivered' },
    { id: 'Cancelled', labelBn: 'বাতিলকৃত', labelEn: 'Cancelled' },
  ];

  const matchesTab = (order: Order, tabId: string) => {
    if (tabId === 'all') return true;
    return order.status === tabId;
  };

  const filteredOrders = orders.filter((order) => {
    if (!matchesTab(order, activeTab)) {
      return false;
    }
    if (searchId.trim()) {
      return (
        order.id.toLowerCase().includes(searchId.toLowerCase()) ||
        order.customer.phone.includes(searchId)
      );
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      case 'Shipped':
      case 'Out for Delivery':
        return 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800/60';
      case 'Processing':
      case 'Confirmed':
      case 'Order Confirmed':
        return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
      case 'Cancelled':
        return 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60';
      default:
        return 'bg-gray-100 dark:bg-[#1a271e] text-gray-800 dark:text-slate-200 border-gray-200 dark:border-[#27392c]';
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigateTo('home')}
            className="p-2 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-gray-100 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-slate-100">
              {language === 'bn' ? 'আমার অর্ডার সমূহ (My Orders)' : 'My Orders'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn' ? 'আপনার সকল অর্ডারের তালিকা ও অগ্রগতি ট্র্যাক করুন' : 'Track and review all previous purchases'}
            </p>
          </div>
        </div>

        <button
          onClick={() => navigateTo('order-tracking')}
          className="text-xs font-bold text-[#007A3D] dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-full border border-[#007A3D]/20 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors flex items-center gap-1 cursor-pointer"
        >
          <Truck className="w-3.5 h-3.5" />
          <span>লাইভ অর্ডার ট্র্যাকার</span>
        </button>
      </div>

      {/* Search by Order ID */}
      <div className="relative">
        <input
          type="text"
          value={searchId}
          onChange={(e) => setSearchId(e.target.value)}
          placeholder="অর্ডার আইডি (যেমন: HB-2026-...) অথবা ফোন নম্বর দিয়ে খুঁজুন..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] text-xs bg-white dark:bg-[#141f17] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:border-[#007A3D] outline-hidden"
        />
        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          const count = orders.filter((o) => matchesTab(o, tab.id)).length;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#007A3D] text-white shadow-xs'
                  : 'bg-white dark:bg-[#141f17] text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-[#27392c] hover:border-gray-300 dark:hover:border-emerald-700'
              }`}
            >
              <span>{language === 'bn' ? tab.labelBn : tab.labelEn}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-gray-100 dark:bg-[#1a271e] text-gray-500 dark:text-slate-400'
                }`}
              >
                {formatLocalizedNumber(count, language)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-[#141f17] rounded-3xl border border-gray-200 dark:border-[#27392c] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-gray-50 dark:bg-[#1a271e] text-gray-400 mx-auto flex items-center justify-center">
            <Package className="w-7 h-7" />
          </div>
          <h3 className="font-bold text-gray-800 dark:text-slate-100 text-base">কোনো অর্ডার পাওয়া যায়নি</h3>
          <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
            এই ফিল্টারে আপনার কোনো পূর্ববর্তী অর্ডার রেকর্ড নেই।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const cancelStatus = getOrderCancellationStatus(order, cancellationHours, now);

            return (
              <div
                key={order.id}
                className="bg-white dark:bg-[#141f17] rounded-2xl border border-gray-200 dark:border-[#27392c] p-4 sm:p-5 shadow-xs space-y-4 hover:border-[#007A3D]/40 transition-colors"
              >
                {/* Order Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-[#27392c] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-[#007A3D] dark:text-emerald-400">
                      {order.id}
                    </span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-500 dark:text-slate-400">{order.date}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!cancelStatus.isTerminalStatus && (
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                          cancelStatus.isExpired
                            ? 'bg-gray-100 dark:bg-[#1a271e] text-gray-500 dark:text-slate-400 border-gray-200 dark:border-[#27392c]'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>
                          {language === 'bn'
                            ? cancelStatus.isExpired
                              ? 'বাতিল/ডিলিট সময়সীমা শেষ'
                              : `বাতিল/ডিলিট: ${cancelStatus.remainingLabelBn}`
                            : cancelStatus.isExpired
                              ? 'Cancel/Delete window expired'
                              : `Cancel/Delete: ${cancelStatus.remainingLabelEn}`}
                        </span>
                      </span>
                    )}

                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Items Preview */}
                <div className="space-y-2">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image}
                          alt=""
                          className="w-10 h-10 object-contain rounded-lg bg-gray-50 dark:bg-[#1a271e] p-1 border border-gray-100 dark:border-[#27392c]"
                        />
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-slate-100">{item.nameBn || item.name}</p>
                          <span className="text-[11px] text-gray-400 dark:text-slate-500 tabular-nums">
                            {formatLocalizedNumber(item.quantity, language)} x {formatCurrency(item.price, language)}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-gray-800 dark:text-slate-200">
                        {formatCurrency(item.price * item.quantity, language)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Order Card Footer & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-[#27392c]">
                  <div className="text-xs">
                    <span className="text-gray-500 dark:text-slate-400">মোট মূল্য: </span>
                    <strong className="text-sm font-black text-gray-900 dark:text-slate-100">
                      {formatCurrency(order.totalAmount, language)}
                    </strong>
                    <span className="text-[11px] text-gray-400 dark:text-slate-500 ml-2">
                      ({order.paymentMethod})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => navigateTo('order-tracking', { orderId: order.id })}
                      className="px-3 py-1.5 bg-[#007A3D] hover:bg-[#006030] text-white text-xs font-bold rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>ট্র্যাক করুন</span>
                    </button>

                    <button
                      onClick={() => navigateTo('order-confirmation', { orderId: order.id })}
                      className="px-3 py-1.5 border border-gray-300 dark:border-[#27392c] hover:bg-gray-50 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>রসিদ</span>
                    </button>

                    {cancelStatus.canCancel && (
                      <button
                        onClick={() => {
                          setCancellingOrder(order);
                          setCancelReason('ভুল পণ্য অর্ডার করেছিলাম');
                          setCustomReason('');
                        }}
                        className="px-3 py-1.5 border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        title={
                          language === 'bn'
                            ? 'নির্ধারিত সময়সীমার মধ্যে অর্ডার বাতিল করুন'
                            : 'Cancel order within allowed window'
                        }
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'অর্ডার বাতিল' : 'Cancel Order'}</span>
                      </button>
                    )}

                    {cancelStatus.canDelete && (
                      <button
                        onClick={() => setDeletingOrder(order)}
                        className="px-3 py-1.5 border border-rose-300 dark:border-rose-800/60 bg-white dark:bg-[#1a271e] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        title={
                          language === 'bn'
                            ? 'অর্ডার স্থায়ীভাবে ডিলিট করুন'
                            : 'Delete order permanently'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'অর্ডার ডিলিট' : 'Delete Order'}</span>
                      </button>
                    )}

                    {order.status === 'Delivered' && (
                      <>
                        <button
                          onClick={() => navigateTo('returns', { orderId: order.id })}
                          className="px-3 py-1.5 border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 dark:hover:bg-orange-950/60 text-orange-700 dark:text-orange-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          title="রিটার্ন আবেদন"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>রিটার্ন</span>
                        </button>

                        <button
                          onClick={() =>
                            navigateTo('reviews', { productId: order.items[0]?.productId })
                          }
                          className="px-3 py-1.5 border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          title="রিভিউ দিন"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>রিভিউ</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customer Order Cancellation Modal */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-bold text-base text-gray-900 dark:text-gray-100">অর্ডার বাতিল নিশ্চিতকরণ</h3>
              </div>
              <button
                onClick={() => setCancellingOrder(null)}
                className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-2xl text-xs space-y-1">
              <p className="flex justify-between">
                <span className="text-gray-500">অর্ডার আইডি:</span>
                <span className="font-mono font-bold text-[#007A3D]">{cancellingOrder.id}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-gray-500">মোট মূল্য:</span>
                <span className="font-bold text-gray-900 dark:text-gray-100">{formatCurrency(cancellingOrder.totalAmount, language)}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-gray-500">পণ্য সংখ্যা:</span>
                <span className="text-gray-800 dark:text-gray-200 tabular-nums">
                  {formatLocalizedNumber(cancellingOrder.items.length, language)} টি আইটেম
                </span>
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="font-bold text-gray-700 dark:text-gray-300">অর্ডার বাতিলের কারণ নির্বাচন করুন:</label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden bg-white dark:bg-[#1a271e]"
              >
                <option value="ভুল পণ্য অর্ডার করেছিলাম">ভুল পণ্য অর্ডার করেছিলাম</option>
                <option value="ডেলিভারি ঠিকানা পরিবর্তন করতে হবে">ডেলিভারি ঠিকানা পরিবর্তন করতে হবে</option>
                <option value="পেমেন্ট পদ্ধতিতে পরিবর্তন চাই">পেমেন্ট পদ্ধতিতে পরিবর্তন চাই</option>
                <option value="দেরি হবে মনে হচ্ছে">দেরি হবে মনে হচ্ছে</option>
                <option value="অন্যান্য কারণ">অন্যান্য কারণ</option>
              </select>

              {cancelReason === 'অন্যান্য কারণ' && (
                <input
                  type="text"
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="সংক্ষেপে কারণ লিখুন..."
                  className="w-full p-2 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden mt-1 text-xs"
                />
              )}
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed tabular-nums">
              নির্ধারিত {formatLocalizedNumber(cancellationHours, language)} ঘণ্টার সময়সীমার মধ্যে অর্ডার বাতিল করলে আপনার কোনো চার্জ কাটা হবে না। নিশ্চিত করতে নিচের বাটনে চাপ দিন।
            </p>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="w-1/2 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
              >
                অর্ডার রাখুন (Back)
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalReason = cancelReason === 'অন্যান্য কারণ' && customReason.trim() ? customReason.trim() : cancelReason;
                  cancelCustomerOrder(cancellingOrder.id, finalReason);
                  setCancellingOrder(null);
                }}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Permanent Order Delete Modal */}
      {deletingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-rose-600">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-base text-gray-900 dark:text-gray-100">
                  {language === 'bn' ? 'অর্ডার স্থায়ীভাবে ডিলিট করুন' : 'Delete Order Permanently'}
                </h3>
              </div>
              <button
                onClick={() => setDeletingOrder(null)}
                className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed tabular-nums">
              আপনি কি নিশ্চিত যে অর্ডার <strong className="font-mono text-[#007A3D]">{deletingOrder.id}</strong> ({formatCurrency(deletingOrder.totalAmount, language)}) স্থায়ীভাবে মুছে ফেলতে চান? নির্ধারিত {formatLocalizedNumber(cancellationHours, language)} ঘণ্টার মধ্যে এটি ডিলিট করা সম্ভব।
            </p>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setDeletingOrder(null)}
                className="w-1/2 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
              >
                ফিরে যান (Keep)
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCustomerOrder(deletingOrder.id);
                  setDeletingOrder(null);
                }}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                হ্যাঁ, স্থায়ীভাবে ডিলিট করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
