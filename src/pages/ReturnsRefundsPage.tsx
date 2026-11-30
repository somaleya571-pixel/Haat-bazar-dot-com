import React, { useState } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  CheckCircle,
  Clock,
  AlertTriangle,
  CreditCard,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatLocalizedNumber } from '../utils/pricing';

export const ReturnsRefundsPage: React.FC = () => {
  const { customer, returns, submitReturnRequest, orders, pageParams, navigateTo, language, showToast } =
    useShop();

  const deliveredOrders = orders.filter((o) => o.status === 'Delivered');

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    pageParams.orderId || deliveredOrders[0]?.id || ''
  );
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [reason, setReason] = useState<string>('Damaged item received');
  const [refundMethod, setRefundMethod] = useState<'bKash' | 'Nagad' | 'Bank Transfer'>('bKash');
  const [accountNumber, setAccountNumber] = useState<string>(customer.phone || '');
  const [comments, setComments] = useState<string>('');

  const currentOrder = orders.find((o) => o.id === selectedOrderId);

  const handleSubmitReturn = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOrderId) {
      showToast('অনুগ্রহ করে ডেলিভার্ড অর্ডার নির্বাচন করুন');
      return;
    }

    const item = currentOrder?.items.find((i) => i.productId === selectedProductId) || currentOrder?.items[0];
    if (!item) {
      showToast('পণ্য নির্বাচন আবশ্যক');
      return;
    }

    if (!accountNumber.trim()) {
      showToast('রিফান্ড প্রাপ্তির একাউন্ট নম্বর দিন');
      return;
    }

    submitReturnRequest({
      orderId: selectedOrderId,
      productId: item.productId,
      productName: item.nameBn || item.name,
      reason,
      refundMethod,
      accountNumber,
      amount: item.price * item.quantity,
      comments,
    });

    setComments('');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Refund Completed':
        return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      case 'Approved':
      case 'Picked Up':
        return 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800/60';
      case 'Pending Review':
        return 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
      default:
        return 'bg-gray-100 dark:bg-[#1a271e] text-gray-800 dark:text-slate-200 border-gray-200 dark:border-[#27392c]';
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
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
              {language === 'bn' ? 'রিটার্ন ও রিফান্ড (Returns & Refunds)' : 'Returns & Refunds'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn'
                ? '৭ দিনের মধ্যে সহজ রিটার্ন ও দ্রুত রিফান্ড আবেদন'
                : 'Hassle-free 7-day product return and refund requests'}
            </p>
          </div>
        </div>
      </div>

      {/* Return Policy Notice */}
      <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl p-4 border border-emerald-100 dark:border-emerald-800/60 flex items-start gap-3 text-xs text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong>হাট বাজার ৭ দিনের রিটার্ন পলিসি:</strong>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-300/90 mt-0.5">
            পণ্য ডেলিভারি পাওয়ার ৭ দিনের ভেতর ক্ষতিগ্রস্ত, মেয়াদোত্তীর্ণ বা অস্বস্তিকর পণ্যের ক্ষেত্রে ১০০% ক্যাশব্যাক অথবা রিফান্ড নিশ্চিত করা হয়।
          </p>
        </div>
      </div>

      {/* Return Request Form */}
      <form
        onSubmit={handleSubmitReturn}
        className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4"
      >
        <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-2.5 flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-[#007A3D] dark:text-emerald-400" />
          <span>নতুন রিটার্ন ও রিফান্ড আবেদন দাখিল করুন</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Select Order */}
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-slate-300">অর্ডার নির্বাচন করুন</label>
            <select
              value={selectedOrderId}
              onChange={(e) => {
                setSelectedOrderId(e.target.value);
                setSelectedProductId('');
              }}
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100"
              required
            >
              <option value="">অর্ডার নির্বাচন করুন...</option>
              {deliveredOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} - {formatCurrency(o.totalAmount, language)} ({o.date})
                </option>
              ))}
            </select>
          </div>

          {/* Select Product from Order */}
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-slate-300">ফেরতযোগ্য পণ্য বাছাই</label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 disabled:opacity-50"
              disabled={!currentOrder}
              required
            >
              <option value="">পণ্য নির্বাচন করুন...</option>
              {currentOrder?.items.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.nameBn || item.name} ({formatLocalizedNumber(item.quantity, language)} টি - {formatCurrency(item.price * item.quantity, language)})
                </option>
              ))}
            </select>
          </div>

          {/* Return Reason */}
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-slate-300">রিটার্নের সুনির্দিষ্ট কারণ</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100"
            >
              <option value="Damaged item received">কুরিয়ার পরিবহনে পণ্য ক্ষতিগ্রস্ত হয়েছে</option>
              <option value="Quality issue / Defective">পণ্য খাঁটি বা সন্তোষজনক নয়</option>
              <option value="Expired item">মেয়াদ উত্তীর্ণ পণ্য পাওয়া গেছে</option>
              <option value="Wrong item delivered">ভুল পণ্য ডেলিভারি করা হয়েছে</option>
              <option value="Missing packaging">সিল বা প্যাকেজিং ছেঁড়া ছিল</option>
            </select>
          </div>

          {/* Refund Method */}
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-slate-300">রিফান্ড গ্রহণের মাধ্যম</label>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as any)}
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100"
            >
              <option value="bKash">বিকাশ (bKash)</option>
              <option value="Nagad">নগদ (Nagad)</option>
              <option value="Bank Transfer">ব্যাংক ট্রান্সফার</option>
            </select>
          </div>

          {/* Refund Account Number */}
          <div className="space-y-1 sm:col-span-2">
            <label className="font-bold text-gray-700 dark:text-slate-300">
              রিফান্ড পাঠানোর {refundMethod} নম্বর / ব্যাংক একাউন্ট বিবরণ
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="016XXXXXXXX"
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 font-mono placeholder:text-gray-400 dark:placeholder:text-slate-500"
              required
            />
          </div>

          {/* Optional Details */}
          <div className="space-y-1 sm:col-span-2">
            <label className="font-bold text-gray-700 dark:text-slate-300">অতিরিক্ত মন্তব্য / সমস্যা (ঐচ্ছিক)</label>
            <textarea
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="পণ্যটির অবস্থা সম্পর্কে বিস্তারিত লিখুন..."
              className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!currentOrder}
          className={`w-full py-2.5 rounded-xl text-xs font-bold text-white transition-colors cursor-pointer ${
            currentOrder
              ? 'bg-[#007A3D] hover:bg-[#006030] shadow-xs'
              : 'bg-gray-300 dark:bg-[#1a271e] text-gray-500 dark:text-slate-500 cursor-not-allowed'
          }`}
        >
          রিটার্ন আবেদন সাবমিট করুন (Submit Return Request)
        </button>
      </form>

      {/* Return Requests History */}
      <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
        <h3 className="font-bold text-sm text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-2.5 tabular-nums">
          আপনার পূর্ববর্তী রিটার্ন ও রিফান্ড ইতিহাস ({formatLocalizedNumber(returns.length, language)})
        </h3>

        <div className="space-y-3">
          {returns.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn'
                ? 'আপনার এখনো কোনো রিটার্ন বা রিফান্ড আবেদন নেই।'
                : 'You have no return or refund requests yet.'}
            </div>
          ) : (
            returns.map((ret) => (
            <div
              key={ret.id}
              className="p-4 rounded-2xl border border-gray-200 dark:border-[#27392c] bg-gray-50/50 dark:bg-[#1a271e] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#007A3D] dark:text-emerald-400">{ret.id}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusColor(
                    ret.status
                  )}`}
                >
                  {ret.status}
                </span>
              </div>

              <div className="flex justify-between items-baseline">
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-slate-100">{ret.productName}</h4>
                  <p className="text-gray-500 dark:text-slate-400 text-[11px]">
                    অর্ডার: {ret.orderId} • কারণ: {ret.reason}
                  </p>
                </div>
                <span className="font-black text-gray-900 dark:text-slate-100 text-sm">
                  {formatCurrency(ret.amount, language)}
                </span>
              </div>

              <div className="flex justify-between items-center text-[11px] text-gray-400 dark:text-slate-500 pt-1 border-t border-gray-100 dark:border-[#27392c]">
                <span>রিফান্ড মেথড: {ret.refundMethod} ({ret.accountNumber})</span>
                <span>তারিখ: {ret.requestDate}</span>
              </div>

              {ret.comments && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 p-2 rounded-lg">
                  নোট: {ret.comments}
                </p>
              )}
            </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
