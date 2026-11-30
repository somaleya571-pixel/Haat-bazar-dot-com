import React, { useState, useMemo } from 'react';
import {
  Package,
  ShoppingCart,
  Users,
  Clock,
  AlertTriangle,
  ArrowRight,
  Wallet,
  Headphones,
  Truck,
  Plus,
  Settings,
  Star,
  Store,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import {
  calculateEffectivePrice,
  formatCurrency,
  formatLocalizedNumber,
} from '../../utils/pricing';
import { AdminMenuTab } from '../../types';

function parseOrderDate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  const isoCandidate =
    dateStr.includes(' ') && !dateStr.includes('T') ? dateStr.replace(' ', 'T') : dateStr;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const AdminDashboardHome: React.FC = () => {
  const {
    orders,
    products,
    customersList,
    sellers,
    couriers,
    tickets,
    reviews,
    paymentSettings,
    setAdminTab,
    adminLanguage,
  } = useShop();

  const isBn = adminLanguage === 'bn';
  const [dateFilter, setDateFilter] = useState<'today' | '7days' | '30days' | 'all'>('30days');

  const filteredOrders = useMemo(() => {
    if (dateFilter === 'all') return orders;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    return orders.filter((order) => {
      const parsed = parseOrderDate(order.date);
      if (!parsed) return dateFilter === '30days';
      const ts = parsed.getTime();
      if (dateFilter === 'today') return ts >= startOfToday;
      if (dateFilter === '7days') return ts >= now.getTime() - 7 * 24 * 60 * 60 * 1000;
      return ts >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
    });
  }, [orders, dateFilter]);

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
  const activeCustomersCount = customersList.filter((c) => c.status !== 'Suspended').length;
  const activeCouriersCount = couriers.filter((c) => c.isActive).length;
  const openTicketsCount = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'Pending').length;
  const approvedReviewsCount = reviews.filter((r) => r.status !== 'Hidden').length;

  const enabledPaymentMethods = [
    paymentSettings.codEnabled ? 'COD' : null,
    paymentSettings.bKashEnabled ? 'bKash' : null,
    paymentSettings.nagadEnabled ? 'Nagad' : null,
  ].filter(Boolean);

  // Strictly 3 rows × 3 compact cards per row = 9 live operational cards
  const dashboardCards: Array<{
    id: string;
    title: string;
    value: string;
    meta: string;
    actionLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    target: AdminMenuTab;
  }> = [
    // Row 1: Revenue, Orders, Active Products
    {
      id: 'revenue',
      title: isBn ? 'মোট বিক্রয়' : 'Total Sales',
      value: formatCurrency(totalSales, adminLanguage),
      meta: isBn
        ? `গড় অর্ডার: ${formatCurrency(avgOrderValue, adminLanguage)}`
        : `Avg order: ${formatCurrency(avgOrderValue, adminLanguage)}`,
      actionLabel: isBn ? 'রিপোর্ট দেখুন' : 'View Reports',
      icon: Wallet,
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/70 text-[#006B35] dark:text-emerald-400',
      target: 'reports',
    },
    {
      id: 'orders',
      title: isBn ? 'অর্ডার ও ডেলিভারি' : 'Orders & Fulfillment',
      value: formatLocalizedNumber(totalOrders, adminLanguage),
      meta: isBn
        ? `${formatLocalizedNumber(pendingOrders, adminLanguage)} অপেক্ষমাণ · ${formatLocalizedNumber(deliveredOrders, adminLanguage)} সম্পন্ন`
        : `${formatLocalizedNumber(pendingOrders, adminLanguage)} pending · ${formatLocalizedNumber(deliveredOrders, adminLanguage)} delivered`,
      actionLabel: isBn ? 'অর্ডার ম্যানেজ' : 'Manage Orders',
      icon: ShoppingCart,
      iconBg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
      target: 'orders',
    },
    {
      id: 'products',
      title: isBn ? 'পণ্য ক্যাটালগ' : 'Product Catalog',
      value: formatLocalizedNumber(totalProducts, adminLanguage),
      meta: isBn
        ? `${formatLocalizedNumber(inStockCount, adminLanguage)} স্টকে · ${formatLocalizedNumber(discountedProductsCount, adminLanguage)} ছাড়ে`
        : `${formatLocalizedNumber(inStockCount, adminLanguage)} in stock · ${formatLocalizedNumber(discountedProductsCount, adminLanguage)} discounted`,
      actionLabel: isBn ? 'পণ্য পরিচালনা' : 'Manage Products',
      icon: Package,
      iconBg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
      target: 'products',
    },

    // Row 2: Pending Queue, Stock Alerts, Customers
    {
      id: 'pending-queue',
      title: isBn ? 'অপেক্ষমাণ প্রক্রিয়া' : 'Pending Queue',
      value: formatLocalizedNumber(pendingOrders, adminLanguage),
      meta: isBn
        ? 'কনফার্মেশন ও প্যাকিং বাকি'
        : 'Awaiting confirmation or packing',
      actionLabel: isBn ? 'অর্ডার চেক' : 'Review Orders',
      icon: Clock,
      iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      target: 'orders',
    },
    {
      id: 'low-stock',
      title: isBn ? 'কম স্টক সতর্কতা' : 'Low Stock Alerts',
      value: formatLocalizedNumber(lowStockCount, adminLanguage),
      meta: isBn
        ? '১০ বা তার কম ইউনিট বাকি'
        : 'Products with 10 or fewer units',
      actionLabel: isBn ? 'স্টক আপডেট' : 'Restock Items',
      icon: AlertTriangle,
      iconBg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      target: 'products',
    },
    {
      id: 'customers',
      title: isBn ? 'নিবন্ধিত গ্রাহক' : 'Customers',
      value: formatLocalizedNumber(totalCustomers, adminLanguage),
      meta: isBn
        ? `${formatLocalizedNumber(activeCustomersCount, adminLanguage)} সক্রিয় · ${formatLocalizedNumber(sellers.length, adminLanguage)} সেলার`
        : `${formatLocalizedNumber(activeCustomersCount, adminLanguage)} active · ${formatLocalizedNumber(sellers.length, adminLanguage)} sellers`,
      actionLabel: isBn ? 'গ্রাহক তালিকা' : 'View Customers',
      icon: Users,
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      target: 'customers',
    },

    // Row 3: Couriers, Support & Reviews, Payment Settings
    {
      id: 'couriers',
      title: isBn ? 'কুরিয়ার নেটওয়ার্ক' : 'Courier Network',
      value: `${formatLocalizedNumber(activeCouriersCount, adminLanguage)}/${formatLocalizedNumber(couriers.length, adminLanguage)}`,
      meta: isBn
        ? `সাফল্য হার: ${formatLocalizedNumber(deliverySuccessRate, adminLanguage)}%`
        : `Delivery rate: ${formatLocalizedNumber(deliverySuccessRate, adminLanguage)}%`,
      actionLabel: isBn ? 'কুরিয়ার সেটআপ' : 'Courier Setup',
      icon: Truck,
      iconBg: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      target: 'couriers',
    },
    {
      id: 'support',
      title: isBn ? 'সাপোর্ট ও রিভিউ' : 'Support & Reviews',
      value: formatLocalizedNumber(openTicketsCount, adminLanguage),
      meta: isBn
        ? `${formatLocalizedNumber(approvedReviewsCount, adminLanguage)} রিভিউ (${formatLocalizedNumber(pendingReviewsCount, adminLanguage)} অপেক্ষমাণ)`
        : `${formatLocalizedNumber(approvedReviewsCount, adminLanguage)} reviews (${formatLocalizedNumber(pendingReviewsCount, adminLanguage)} pending)`,
      actionLabel: isBn ? 'সাপোর্ট খুলুন' : 'Open Helpdesk',
      icon: openTicketsCount > 0 ? Headphones : Star,
      iconBg: 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400',
      target: openTicketsCount > 0 ? 'support' : 'reviews',
    },
    {
      id: 'payments',
      title: isBn ? 'পেমেন্ট ও স্টোর সেটিংস' : 'Payments & Settings',
      value: formatLocalizedNumber(enabledPaymentMethods.length, adminLanguage),
      meta:
        enabledPaymentMethods.length > 0
          ? enabledPaymentMethods.join(' · ')
          : isBn
          ? 'কোনো মেথড সক্রিয় নয়'
          : 'No methods active',
      actionLabel: isBn ? 'সেটিংস খুলুন' : 'Open Settings',
      icon: sellers.length > 0 ? Settings : Store,
      iconBg: 'bg-slate-100 dark:bg-[#1a271e] text-slate-700 dark:text-slate-300',
      target: 'settings',
    },
  ];

  const dateFilterOptions = [
    { key: 'today', label: isBn ? 'আজ' : 'Today' },
    { key: '7days', label: isBn ? '৭ দিন' : '7D' },
    { key: '30days', label: isBn ? '৩০ দিন' : '30D' },
    { key: 'all', label: isBn ? 'সব' : 'All' },
  ] as const;

  return (
    <div className="space-y-5 pb-12 viewport-padding-safe">
      {/* Compact Workspace Header */}
      <section className="bg-white dark:bg-[#141f17] rounded-2xl px-4 py-4 sm:px-5 sm:py-4 border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {isBn ? 'অ্যাডমিন ড্যাশবোর্ড' : 'Admin Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {isBn
              ? 'লাইভ স্টোর কার্যক্রম — যেকোনো বক্সে ক্লিক করে সরাসরি পরিচালনা করুন'
              : 'Live store metrics — click any card to jump directly to its management view'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#1a271e] rounded-xl border border-slate-200 dark:border-[#27392c] text-xs">
            {dateFilterOptions.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setDateFilter(item.key)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  dateFilter === item.key
                    ? 'bg-white dark:bg-[#141f17] text-[#006B35] dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAdminTab('products')}
            className="px-3.5 py-1.5 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? 'নতুন পণ্য' : 'Add Product'}</span>
          </button>
        </div>
      </section>

      {/* Compact 3x3 Grid: Strictly 3 items per line across 3 rows (9 items total) */}
      <section className="grid grid-cols-3 gap-2 sm:gap-3">
        {dashboardCards.slice(0, 9).map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setAdminTab(card.target)}
              className="text-left p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500 transition-colors cursor-pointer group flex flex-col justify-between gap-2 shadow-2xs min-w-0"
            >
              <div className="flex items-start justify-between gap-1.5 sm:gap-2.5 w-full min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 block truncate">
                    {card.title}
                  </span>
                  <span className="text-sm sm:text-lg lg:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight mt-0.5 block truncate">
                    {card.value}
                  </span>
                </div>
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl shrink-0 ${card.iconBg}`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>

              <div className="pt-1.5 border-t border-slate-100 dark:border-[#27392c] flex items-center justify-between gap-1 w-full text-[10px] sm:text-[11px] min-w-0">
                <span className="hidden md:block text-slate-500 dark:text-slate-400 truncate">
                  {card.meta}
                </span>
                <span className="inline-flex items-center gap-0.5 sm:gap-1 font-bold text-[#006B35] dark:text-emerald-400 shrink-0 whitespace-nowrap md:ml-auto max-w-full truncate">
                  <span className="truncate">{card.actionLabel}</span>
                  <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
};
