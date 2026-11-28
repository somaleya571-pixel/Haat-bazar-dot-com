import React, { useState, useMemo } from 'react';
import {
  Package,
  ShoppingCart,
  Users,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  ArrowRight,
  Wallet,
  Headphones,
  Truck,
  Plus,
  Settings,
  XCircle,
  Tag,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { calculateEffectivePrice } from '../../utils/pricing';
import { Order } from '../../types';

function parseOrderDate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  const isoCandidate = dateStr.includes(' ') && !dateStr.includes('T')
    ? dateStr.replace(' ', 'T')
    : dateStr;
  const parsed = new Date(isoCandidate);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
}

export const AdminDashboardHome: React.FC = () => {
  const {
    orders,
    products,
    customersList,
    sellers,
    couriers,
    tickets,
    setAdminTab,
    language,
  } = useShop();

  const isBn = language === 'bn';

  const [dateFilter, setDateFilter] = useState<'today' | '7days' | '30days' | 'all' | 'custom'>('30days');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const filteredOrders = useMemo(() => {
    if (dateFilter === 'all') return orders;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return orders.filter((order) => {
      const parsed = parseOrderDate(order.date);
      if (!parsed) {
        return dateFilter === '30days';
      }
      const ts = parsed.getTime();
      if (dateFilter === 'today') {
        return ts >= startOfToday;
      }
      if (dateFilter === '7days') {
        return ts >= now.getTime() - 7 * 24 * 60 * 60 * 1000;
      }
      if (dateFilter === '30days') {
        return ts >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
      }
      if (dateFilter === 'custom') {
        const startTs = customStart ? new Date(`${customStart}T00:00:00`).getTime() : 0;
        const endTs = customEnd ? new Date(`${customEnd}T23:59:59.999`).getTime() : Infinity;
        return ts >= startTs && ts <= endTs;
      }
      return true;
    });
  }, [orders, dateFilter, customStart, customEnd]);

  // Real computed metrics
  const totalOrders = filteredOrders.length;
  const totalSales = filteredOrders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Refunded')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const avgOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  const pendingOrders = filteredOrders.filter(
    (o) => o.status === 'Pending' || o.status === 'New Order' || o.status === 'Processing'
  ).length;
  const deliveredOrders = filteredOrders.filter((o) => o.status === 'Delivered').length;
  const deliverySuccessRate =
    totalOrders > 0 ? Math.round((deliveredOrders / totalOrders) * 100) : 100;

  const todaySales = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return orders
      .filter((o) => {
        if (o.status === 'Cancelled' || o.status === 'Refunded') return false;
        const parsed = parseOrderDate(o.date);
        return parsed ? parsed.getTime() >= startOfToday : false;
      })
      .reduce((sum, o) => sum + o.totalAmount, 0);
  }, [orders]);

  const totalProducts = products.length;
  const inStockCount = products.filter((p) => p.stock > 0 && p.isAvailable !== false).length;
  const lowStockCount = products.filter((p) => p.stock <= 10).length;
  const discountedProductsCount = products.filter((p) =>
    calculateEffectivePrice(
      p.regularPrice,
      p.discountPercentage,
      p.discountStartDate,
      p.discountEndDate
    ).isDiscountActive
  ).length;

  const totalCustomers = customersList.length;
  const suspendedCustomersCount = customersList.filter((c) => c.status === 'Suspended').length;
  const activeCustomersCount = totalCustomers - suspendedCustomersCount;
  const totalSellers = sellers.length;
  const activeCouriersCount = couriers.filter((c) => c.isActive).length;
  const cancelledOrdersCount = orders.filter((o) => o.status === 'Cancelled').length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length;

  const recentOrders = useMemo(() => filteredOrders.slice(0, 6), [filteredOrders]);

  const getOrderStatusBadge = (status: Order['status']) => {
    if (status === 'Delivered') {
      return {
        label: isBn ? 'ডেলিভার্ড' : 'Delivered',
        classes: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60',
        Icon: CheckCircle2,
      };
    }
    if (status === 'Cancelled' || status === 'Refunded') {
      return {
        label: status === 'Cancelled' ? (isBn ? 'বাতিল' : 'Cancelled') : (isBn ? 'রিফান্ডেড' : 'Refunded'),
        classes: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60',
        Icon: XCircle,
      };
    }
    return {
      label: status,
      classes: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60',
      Icon: Clock,
    };
  };

  const kpiCards = [
    {
      id: 'revenue',
      label: isBn ? 'মোট বিক্রয়' : 'Total Revenue',
      value: `৳${totalSales.toLocaleString()}`,
      subtext: isBn
        ? `গড় অর্ডার: ৳${avgOrderValue.toLocaleString()}`
        : `Avg order: ৳${avgOrderValue.toLocaleString()}`,
      icon: Wallet,
      iconClasses: 'bg-emerald-50 dark:bg-emerald-950/70 text-[#006B35] dark:text-emerald-400',
      target: 'reports' as const,
    },
    {
      id: 'orders',
      label: isBn ? 'মোট অর্ডার' : 'Total Orders',
      value: totalOrders.toString(),
      subtext: isBn
        ? `${pendingOrders} অপেক্ষমাণ · ${deliveredOrders} সম্পন্ন`
        : `${pendingOrders} pending · ${deliveredOrders} delivered`,
      icon: ShoppingCart,
      iconClasses: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
      target: 'orders' as const,
    },
    {
      id: 'products',
      label: isBn ? 'পণ্য ক্যাটালগ' : 'Active Catalog',
      value: totalProducts.toString(),
      subtext: isBn
        ? `${inStockCount} স্টকে · ${discountedProductsCount} ছাড়ে`
        : `${inStockCount} in stock · ${discountedProductsCount} on sale`,
      icon: Package,
      iconClasses: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
      target: 'products' as const,
    },
    {
      id: 'customers',
      label: isBn ? 'নিবন্ধিত গ্রাহক' : 'Customers',
      value: totalCustomers.toString(),
      subtext: isBn
        ? `${activeCustomersCount} সক্রিয় · ${totalSellers} সেলার`
        : `${activeCustomersCount} active · ${totalSellers} sellers`,
      icon: Users,
      iconClasses: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      target: 'customers' as const,
    },
  ];

  const dateFilterOptions = [
    { key: 'today', label: isBn ? 'আজ' : 'Today' },
    { key: '7days', label: isBn ? '৭ দিন' : '7 Days' },
    { key: '30days', label: isBn ? '৩০ দিন' : '30 Days' },
    { key: 'all', label: isBn ? 'সব সময়' : 'All' },
    { key: 'custom', label: isBn ? 'কাস্টম' : 'Custom' },
  ] as const;

  return (
    <div className="space-y-6 pb-16 viewport-padding-safe">
      {/* 1. CLEAN WORKSPACE HEADER */}
      <section className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {isBn ? 'ড্যাশবোর্ড ওভারভিউ' : 'Dashboard Overview'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? 'অর্ডার, রাজস্ব, পণ্য ক্যাটালগ ও গ্রাহক কার্যক্রমের সারসংক্ষেপ'
                : 'Summary of orders, revenue, product catalog, and customer operations'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Segmented Date Range Filter */}
            <div className="flex items-center p-1 bg-slate-100 dark:bg-[#1a271e] rounded-xl border border-slate-200 dark:border-[#27392c] text-xs">
              {dateFilterOptions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setDateFilter(item.key)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    dateFilter === item.key
                      ? 'bg-white dark:bg-[#141f17] text-[#006B35] dark:text-emerald-400 shadow-2xs border border-slate-200/80 dark:border-[#2e4334]'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Single Primary CTA */}
            <button
              type="button"
              onClick={() => setAdminTab('products')}
              className="px-4 py-2 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন পণ্য যোগ করুন' : 'Add Product'}</span>
            </button>
          </div>
        </div>

        {/* Custom Date Range Picker Drawer */}
        {dateFilter === 'custom' && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-[#27392c] flex flex-wrap items-center gap-3 text-xs">
            <Calendar className="w-4 h-4 text-[#006B35] dark:text-emerald-400" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {isBn ? 'তারিখের সীমা:' : 'Date range:'}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#1a271e] border border-slate-300 dark:border-[#2e4334] font-mono text-slate-900 dark:text-slate-100"
              />
              <span className="text-slate-400">{isBn ? 'থেকে' : 'to'}</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#1a271e] border border-slate-300 dark:border-[#2e4334] font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </section>

      {/* 2. PRIMARY 4-KPI SUMMARY STRIP */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.id}
              type="button"
              onClick={() => setAdminTab(kpi.target)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex flex-col justify-between gap-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                    {kpi.label}
                  </span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight mt-1 block">
                    {kpi.value}
                  </span>
                </div>
                <div className={`p-2.5 rounded-xl shrink-0 ${kpi.iconClasses}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-[#27392c] flex items-center justify-between gap-2 w-full text-xs">
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  {kpi.subtext}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
            </button>
          );
        })}
      </section>

      {/* 3. BALANCED 2-COLUMN OPERATIONS WORKSPACE */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Recent Orders Feed */}
        <div className="lg:col-span-7 bg-white dark:bg-[#141f17] rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#27392c] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isBn ? 'সাম্প্রতিক অর্ডার প্রবাহ' : 'Recent Orders'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn ? 'সর্বশেষ গ্রাহক অর্ডার এবং বর্তমান অবস্থা' : 'Latest customer orders and current status'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdminTab('orders')}
              className="text-xs font-bold text-[#006B35] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{isBn ? 'সব অর্ডার' : 'View All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-[#1a271e] text-slate-400">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {isBn ? 'নির্বাচিত সময়ে কোনো অর্ডার নেই' : 'No orders in selected range'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isBn
                    ? 'কাস্টমার অর্ডার করলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।'
                    : 'Customer orders will appear here automatically once placed.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDateFilter('all')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2e4334] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1a271e] cursor-pointer"
              >
                {isBn ? 'সব অর্ডার দেখুন' : 'Show All Orders'}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#27392c] flex-1">
              {recentOrders.map((order) => {
                const badge = getOrderStatusBadge(order.status);
                const StatusIcon = badge.Icon;
                const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => setAdminTab('orders')}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1a271e]/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {order.id}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                          {order.customer.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        <span>{itemCount} {isBn ? 'টি পণ্য' : 'items'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{order.date}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        ৳{order.totalAmount.toLocaleString()}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.classes}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        <span>{badge.label}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Operations Checklist & Health */}
        <div className="lg:col-span-5 bg-white dark:bg-[#141f17] rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-100 dark:border-[#27392c]">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isBn ? 'জরুরি কার্যক্রম ও অবস্থা' : 'Action Queue & Store Health'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn ? 'দৈনিক যাচাই ও দ্রুত পদক্ষেপের তালিকা' : 'Items requiring attention across store operations'}
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#27392c]">
              <button
                type="button"
                onClick={() => setAdminTab('orders')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1a271e]/70 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {isBn ? 'অপেক্ষমাণ অর্ডার' : 'Pending Orders'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBn ? 'প্যাকিং ও কনফার্মেশন বাকি' : 'Awaiting packing or confirmation'}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {pendingOrders}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminTab('products')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1a271e]/70 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {isBn ? 'কম স্টক সতর্কতা' : 'Low Stock Alerts'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBn ? '১০ বা তার কম স্টক আছে' : 'Products with 10 or fewer units'}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {lowStockCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminTab('support')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1a271e]/70 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
                    <Headphones className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {isBn ? 'সাপোর্ট ও অভিযোগ' : 'Open Support Tickets'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBn ? 'গ্রাহকের অপেক্ষমাণ বার্তা' : 'Customer queries awaiting reply'}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {openTicketsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAdminTab('couriers')}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#1a271e]/70 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-400 shrink-0">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {isBn ? 'সক্রিয় কুরিয়ার নেটওয়ার্ক' : 'Active Courier Network'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBn ? `ডেলিভারি সাফল্য হার: ${deliverySuccessRate}%` : `Fulfillment rate: ${deliverySuccessRate}%`}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {activeCouriersCount}/{couriers.length}
                </span>
              </button>
            </div>
          </div>

          {/* Quiet Footer Summary Row */}
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#1a271e] border-t border-slate-100 dark:border-[#27392c] rounded-b-2xl flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {isBn ? 'আজকের বিক্রয়:' : "Today's sales:"}{' '}
              <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                ৳{todaySales.toLocaleString()}
              </strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {isBn
                ? `${suspendedCustomersCount} সাসপেন্ডেড`
                : `${suspendedCustomersCount} suspended`}
            </span>
          </div>
        </div>
      </section>

      {/* 4. QUICK MANAGEMENT SHORTCUTS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setAdminTab('products')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex items-start gap-3 shadow-xs"
        >
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-400 shrink-0">
            <Tag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors">
              {isBn ? 'পণ্য ও ডিসকাউন্ট কন্ট্রোল' : 'Products & Discounts'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {isBn
                ? `${discountedProductsCount}টি পণ্যে ছাড় সক্রিয় আছে`
                : `${discountedProductsCount} items with active discount`}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('orders')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex items-start gap-3 shadow-xs"
        >
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors">
              {isBn ? 'বাতিল ও অর্ডার ব্যবস্থাপনা' : 'Orders & Cancellations'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {isBn
                ? `${cancelledOrdersCount}টি বাতিল অর্ডার ম্যানেজ করুন`
                : `${cancelledOrdersCount} cancelled orders to manage`}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('customers')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex items-start gap-3 shadow-xs"
        >
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors">
              {isBn ? 'গ্রাহক ও অ্যাকাউন্ট নিয়ন্ত্রণ' : 'Customers & Accounts'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {isBn
                ? `মোট ${totalCustomers} জন নিবন্ধিত গ্রাহক`
                : `${totalCustomers} registered customer accounts`}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('settings')}
          className="text-left p-4 rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex items-start gap-3 shadow-xs"
        >
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#1a271e] text-slate-700 dark:text-slate-300 shrink-0">
            <Settings className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors">
              {isBn ? 'পেমেন্ট ও স্টোর সেটিংস' : 'Payments & Settings'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {isBn
                ? 'বিকাশ, নগদ, সিওডি ও ডেলিভারি চার্জ'
                : 'bKash, Nagad, COD & delivery rules'}
            </p>
          </div>
        </button>
      </section>
    </div>
  );
};
