import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Package,
  Truck,
  Printer,
  ShoppingBag,
  MapPin,
  ArrowLeft,
  Clock,
  XCircle,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatLocalizedNumber } from '../utils/pricing';
import { getOrderCancellationStatus } from '../utils/order';

export const OrderConfirmationPage: React.FC = () => {
  const {
    orders,
    pageParams,
    navigateTo,
    customerLanguage: language,
    websiteSettings,
    cancelCustomerOrder,
    deleteCustomerOrder,
  } = useShop();

  const isBn = language === 'bn';
  const orderId = pageParams.orderId || orders[0]?.id;
  const order = orders.find((o) => o.id === orderId) || orders[0];
  const [now, setNow] = useState<Date>(() => new Date());
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('ভুল পণ্য অর্ডার করেছিলাম');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!order) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-slate-500 dark:text-slate-400">
          {isBn ? 'কোনো অর্ডার পাওয়া যায়নি।' : 'No order found.'}
        </p>
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="px-4 py-2 bg-[#007A3D] text-white rounded-xl text-xs font-bold cursor-pointer"
        >
          {isBn ? 'হোমে ফিরে যান' : 'Return Home'}
        </button>
      </div>
    );
  }

  const cancellationHours = websiteSettings.orderCancellationHours ?? 12;
  const cancelStatus = getOrderCancellationStatus(order, cancellationHours, now);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#27392c] pb-3">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#141f17] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-[#007A3D] text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isBn ? 'হোম পেজে ফিরে যান' : 'Back to Home'}</span>
        </button>
      </div>

      {/* Success Hero Card */}
      <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 sm:p-8 border border-emerald-200 dark:border-[#27392c] shadow-xs text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-[#007A3D] dark:text-emerald-400 mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-100 dark:border-emerald-800/60 inline-block">
            {order.paymentStatus === 'Cash on Delivery'
              ? isBn
                ? 'ক্যাশ অন ডেলিভারি অর্ডার গৃহীত হয়েছে'
                : 'Cash on Delivery Order Received'
              : isBn
              ? 'অর্ডার গৃহীত হয়েছে (পেমেন্ট ভেরিফিকেশন সাপেক্ষ)'
              : 'Order Received (Pending Verification)'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-2">
            {isBn
              ? 'ধন্যবাদ! আপনার অর্ডার সফলভাবে নিশ্চিত হয়েছে'
              : 'Thank you! Your order has been confirmed'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isBn ? 'আপনার অর্ডার ট্র্যাকিং আইডি:' : 'Your Order Tracking ID:'}{' '}
            <strong className="text-[#007A3D] dark:text-emerald-400 font-mono text-sm">
              {order.id}
            </strong>
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('order-tracking', { orderId: order.id })}
            className="px-5 py-2.5 bg-[#007A3D] hover:bg-[#006030] text-white rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>{isBn ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="px-5 py-2.5 bg-slate-100 dark:bg-[#1a271e] hover:bg-slate-200 dark:hover:bg-[#223227] text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{isBn ? 'আরও কেনাকাটা করুন' : 'Continue Shopping'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2.5 border border-slate-300 dark:border-[#2e4334] hover:bg-slate-50 dark:hover:bg-[#1a271e] text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            title={isBn ? 'ইনভয়েস প্রিন্ট করুন' : 'Print Receipt'}
          >
            <Printer className="w-4 h-4" />
            <span>{isBn ? 'প্রিন্ট / রসিদ' : 'Print / Receipt'}</span>
          </button>
        </div>

        {!cancelStatus.isTerminalStatus && (
          <div className="pt-3 border-t border-slate-100 dark:border-[#27392c] flex flex-wrap items-center justify-center gap-2 text-xs">
            <span
              className={`px-3 py-1 rounded-full border inline-flex items-center gap-1 font-semibold ${
                cancelStatus.isExpired
                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? cancelStatus.isExpired
                    ? 'বাতিল ও ডিলিট সময়সীমা শেষ'
                    : `বাতিল/ডিলিট করার সময় বাকি: ${cancelStatus.remainingLabelBn}`
                  : cancelStatus.isExpired
                    ? 'Cancellation window expired'
                    : `Cancel/Delete window: ${cancelStatus.remainingLabelEn}`}
              </span>
            </span>

            {cancelStatus.canCancel && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{isBn ? 'অর্ডার বাতিল করুন' : 'Cancel Order'}</span>
              </button>
            )}

            {cancelStatus.canDelete && (
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'অর্ডার ডিলিট করুন' : 'Delete Order'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Structured Details Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Customer Information */}
        <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-3">
          <h3 className="font-bold text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isBn ? 'গ্রাহকের তথ্য' : 'Customer Details'}</span>
          </h3>

          <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#27392c]">
              <span className="text-slate-400">{isBn ? 'নাম:' : 'Name:'}</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{order.customer.name}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#27392c]">
              <span className="text-slate-400">{isBn ? 'মোবাইল:' : 'Phone:'}</span>
              <span className="font-bold text-slate-900 dark:text-slate-100 font-mono">
                {order.customer.phone}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-[#27392c]">
              <span className="text-slate-400">{isBn ? 'ইমেইল:' : 'Email:'}</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {order.customer.email}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">{isBn ? 'অর্ডারের তারিখ:' : 'Order Date:'}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{order.date}</span>
            </div>
          </div>
        </div>

        {/* Delivery Address */}
        <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-3">
          <h3 className="font-bold text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isBn ? 'ডেলিভারি ঠিকানা' : 'Shipping Address'}</span>
          </h3>

          <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-bold text-slate-900 dark:text-slate-100">
              {order.customer.addressDetails}
            </p>
            <p>
              {isBn ? 'গ্রাম/মহল্লা:' : 'Area:'}{' '}
              <strong className="text-slate-800 dark:text-slate-200">{order.customer.village}</strong>
            </p>
            <p>
              {isBn ? 'থানা:' : 'Thana:'}{' '}
              <strong className="text-slate-800 dark:text-slate-200">{order.customer.thana}</strong>,{' '}
              {isBn ? 'উপজেলা:' : 'Upazila:'}{' '}
              <strong className="text-slate-800 dark:text-slate-200">{order.customer.upazila}</strong>
            </p>
            <p>
              {isBn ? 'জেলা:' : 'District:'}{' '}
              <strong className="text-slate-800 dark:text-slate-200">{order.customer.district}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Order Items Table & Payment Details */}
      <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
        <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-[#27392c] pb-2.5 tabular-nums">
          {isBn
            ? `অর্ডারকৃত পণ্যের তালিকা (${formatLocalizedNumber(order.items.length, language)} টি)`
            : `Ordered Items (${formatLocalizedNumber(order.items.length, language)})`}
        </h3>

        <div className="divide-y divide-slate-100 dark:divide-[#27392c]">
          {order.items.map((item) => (
            <div key={item.productId} className="py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-12 h-12 rounded-xl object-contain bg-slate-50 dark:bg-[#1a271e] p-1 border border-slate-100 dark:border-[#27392c]"
                />
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-slate-100">
                    {isBn ? item.nameBn || item.name : item.name || item.nameBn}
                  </h4>
                  <p className="text-slate-400 text-[11px] tabular-nums">
                    {formatLocalizedNumber(item.quantity, language)} x {formatCurrency(item.price, language)}
                  </p>
                </div>
              </div>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm tabular-nums">
                {formatCurrency(item.price * item.quantity, language)}
              </span>
            </div>
          ))}
        </div>

        {/* Totals Summary */}
        <div className="border-t border-slate-100 dark:border-[#27392c] pt-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>{isBn ? 'উপমোট:' : 'Subtotal:'}</span>
            <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(order.subtotal, language)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>{isBn ? 'ডেলিভারি চার্জ:' : 'Delivery Charge:'}</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {order.deliveryCharge === 0
                ? isBn ? 'ফ্রি (FREE)' : 'FREE'
                : formatCurrency(order.deliveryCharge, language)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>{isBn ? 'পেমেন্ট মেথড:' : 'Payment Method:'}</span>
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {order.paymentMethod} ({order.paymentStatus})
            </span>
          </div>
          {order.trxId && (
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{isBn ? 'ট্রানজেকশন আইডি:' : 'Transaction ID:'}</span>
              <span className="font-mono font-bold text-[#007A3D] dark:text-emerald-400">
                {order.trxId}
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-200 dark:border-[#27392c] flex justify-between items-baseline">
            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {isBn ? 'মোট পরিশোধিত / প্রদেয়:' : 'Total Amount:'}
            </span>
            <span className="text-xl font-bold text-[#007A3D] dark:text-emerald-400 tabular-nums">
              {formatCurrency(order.totalAmount, language)}
            </span>
          </div>
        </div>
      </div>

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  {isBn ? 'অর্ডার বাতিল নিশ্চিতকরণ' : 'Confirm Order Cancellation'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              অর্ডার <strong className="font-mono text-[#007A3D]">{order.id}</strong> বাতিল করতে কারণ নির্বাচন করুন:
            </p>
            <select
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e]"
            >
              <option value="ভুল পণ্য অর্ডার করেছিলাম">ভুল পণ্য অর্ডার করেছিলাম</option>
              <option value="ডেলিভারি ঠিকানা পরিবর্তন করতে হবে">ডেলিভারি ঠিকানা পরিবর্তন করতে হবে</option>
              <option value="পেমেন্ট পদ্ধতিতে পরিবর্তন চাই">পেমেন্ট পদ্ধতিতে পরিবর্তন চাই</option>
              <option value="অন্যান্য কারণ">অন্যান্য কারণ</option>
            </select>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelCustomerOrder(order.id, cancelReason);
                  setShowCancelModal(false);
                }}
                className="w-1/2 py-2.5 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
              >
                বাতিল নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="flex items-center gap-2 text-rose-600">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  {isBn ? 'অর্ডার স্থায়ীভাবে ডিলিট করুন' : 'Delete Order Permanently'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              অর্ডার <strong className="font-mono text-[#007A3D]">{order.id}</strong> স্থায়ীভাবে ডিলিট করতে চান?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="w-1/2 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                onClick={() => {
                  const deleted = deleteCustomerOrder(order.id);
                  setShowDeleteModal(false);
                  if (deleted) navigateTo('my-orders');
                }}
                className="w-1/2 py-2.5 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
              >
                হ্যাঁ, ডিলিট করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
