import React from 'react';
import {
  CheckCircle2,
  Package,
  Truck,
  Printer,
  ShoppingBag,
  MapPin,
  MessageCircle,
  BellRing,
  Clock,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency } from '../utils/pricing';
import { computeEstimatedDeliveryWindow } from '../utils/whatsappNotification';

export const OrderConfirmationPage: React.FC = () => {
  const {
    orders,
    pageParams,
    navigateTo,
    customerLanguage: language,
    orderDispatchAlert,
    officialContact,
  } = useShop();

  const isBn = language === 'bn';
  const orderId = pageParams.orderId || orders[0]?.id;
  const order = orders.find((o) => o.id === orderId) || orders[0];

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

  const eta = computeEstimatedDeliveryWindow(order);
  const matchingAlert =
    orderDispatchAlert && orderDispatchAlert.orderId === order.id ? orderDispatchAlert : null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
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
              ? 'ধন্যবাদ! আপনার অর্ডার সফলভাবে সংরক্ষিত ও নিশ্চিত হয়েছে'
              : 'Thank you! Your order has been saved and received'}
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
      </div>

      {/* Real-time Delivery ETA & WhatsApp / Screen Notification Status */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-[#27392c] pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
              {matchingAlert?.deliveredVia === 'whatsapp' ? (
                <MessageCircle className="w-4 h-4" />
              ) : (
                <BellRing className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {matchingAlert?.deliveredVia === 'whatsapp'
                  ? isBn
                    ? 'হোয়াটসঅ্যাপ অর্ডার আপডেট পাঠানো হয়েছে'
                    : 'WhatsApp Order Update Dispatched'
                  : isBn
                  ? 'অন-স্ক্রিন ও হোয়াটসঅ্যাপ নোটিফিকেশন স্ট্যাটাস'
                  : 'Order Notification & Delivery Estimate'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isBn ? 'অফিশিয়াল হোয়াটসঅ্যাপ:' : 'Official WhatsApp:'}{' '}
                <strong className="font-mono text-slate-700 dark:text-slate-200">
                  {officialContact.whatsapp}
                </strong>
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-300 text-xs font-bold self-start sm:self-auto">
            <Clock className="w-3.5 h-3.5" />
            <span>{isBn ? `ডেলিভারি: ${eta.bn}` : `ETA: ${eta.en}`}</span>
          </div>
        </div>

        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {matchingAlert
            ? isBn
              ? matchingAlert.reasonBn
              : matchingAlert.reasonEn
            : isBn
            ? `আপনার অর্ডারটি সংরক্ষিত হয়েছে। কনফার্ম হওয়ার পর ${eta.bn} (${order.customer.district}) পৌঁছে যাবে।`
            : `Your order is saved and will arrive ${eta.en} in ${order.customer.district} once confirmed.`}
        </p>

        {matchingAlert?.whatsappDeepLink && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={matchingAlert.whatsappDeepLink}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? 'অফিশিয়াল হোয়াটসঅ্যাপে অর্ডার কপি পাঠান / দেখুন'
                  : 'Open Order Copy in Official WhatsApp'}
              </span>
            </a>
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
        <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-[#27392c] pb-2.5">
          {isBn
            ? `অর্ডারকৃত পণ্যের তালিকা (${order.items.length} টি)`
            : `Ordered Items (${order.items.length})`}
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
                  <p className="text-slate-400 text-[11px]">
                    {item.quantity} x {formatCurrency(item.price, language)}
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
    </div>
  );
};
