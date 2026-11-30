import React, { useMemo, useState } from 'react';
import { useShop } from '../../context/ShopContext';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Truck,
  CreditCard,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { formatCurrency, formatLocalizedNumber } from '../../utils/pricing';

interface ReportRow {
  periodKey: string;
  periodLabel: string;
  ordersCount: number;
  revenue: number;
  deliveryFee: number;
  cod: number;
  digital: number;
}

function parseReportDate(raw: string | undefined): Date {
  if (!raw) return new Date();
  const normalized = raw.includes(' ') && !raw.includes('T') ? raw.replace(' ', 'T') : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function getBucketKeyAndLabel(
  date: Date,
  mode: 'daily' | 'weekly' | 'monthly',
  isBn: boolean
): { key: string; label: string } {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  if (mode === 'daily') {
    const key = `${year}-${month}-${day}`;
    return { key, label: isBn ? key : key };
  }

  if (mode === 'weekly') {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dayOfWeek = d.getDay();
    d.setDate(d.getDate() - dayOfWeek);
    const wy = d.getFullYear();
    const wm = String(d.getMonth() + 1).padStart(2, '0');
    const wd = String(d.getDate()).padStart(2, '0');
    const key = `${wy}-${wm}-${wd}`;
    return {
      key,
      label: isBn ? `সপ্তাহ (${key})` : `Week of ${key}`,
    };
  }

  const key = `${year}-${month}`;
  return { key, label: key };
}

export const AdminReportsPage: React.FC = () => {
  const { orders, couriers, customersList, adminLanguage } = useShop();
  const isBn = adminLanguage === 'bn';
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Refunded'),
    [orders]
  );

  const totalGrossSales = useMemo(
    () => validOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    [validOrders]
  );

  const totalDeliveryCharges = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + (o.deliveryCharge || 0), 0),
    [orders]
  );

  const codOrders = useMemo(
    () => validOrders.filter((o) => o.paymentMethod === 'Cash on Delivery'),
    [validOrders]
  );
  const digitalOrders = useMemo(
    () => validOrders.filter((o) => o.paymentMethod === 'bKash' || o.paymentMethod === 'Nagad'),
    [validOrders]
  );

  const codRevenue = useMemo(
    () => codOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    [codOrders]
  );
  const digitalRevenue = useMemo(
    () => digitalOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
    [digitalOrders]
  );

  // Dynamically group real orders into reporting buckets — zero fake/hardcoded rows
  const reportRows = useMemo<ReportRow[]>(() => {
    if (orders.length === 0) return [];
    const buckets = new Map<string, ReportRow>();

    for (const order of orders) {
      const parsedDate = parseReportDate(order.date);
      const { key, label } = getBucketKeyAndLabel(parsedDate, period, isBn);
      const existing = buckets.get(key) || {
        periodKey: key,
        periodLabel: label,
        ordersCount: 0,
        revenue: 0,
        deliveryFee: 0,
        cod: 0,
        digital: 0,
      };

      const isCountedSale = order.status !== 'Cancelled' && order.status !== 'Refunded';
      existing.ordersCount += 1;
      if (order.status !== 'Cancelled') {
        existing.deliveryFee += order.deliveryCharge || 0;
      }
      if (isCountedSale) {
        const amt = order.totalAmount || 0;
        existing.revenue += amt;
        if (order.paymentMethod === 'Cash on Delivery') {
          existing.cod += amt;
        } else if (order.paymentMethod === 'bKash' || order.paymentMethod === 'Nagad') {
          existing.digital += amt;
        }
      }
      buckets.set(key, existing);
    }

    return Array.from(buckets.values()).sort((a, b) =>
      b.periodKey.localeCompare(a.periodKey)
    );
  }, [orders, period, isBn]);

  const periodDelta = useMemo(() => {
    if (reportRows.length < 2) return null;
    const latest = reportRows[0].revenue;
    const prev = reportRows[1].revenue;
    if (prev <= 0) return null;
    return ((latest - prev) / prev) * 100;
  }, [reportRows]);

  const handleExportCSV = () => {
    const headers = [
      'Period',
      'Total Orders',
      'Revenue (BDT)',
      'Delivery Fees (BDT)',
      'COD Collection (BDT)',
      'Digital Payment (BDT)',
    ];
    const rows = reportRows.map((r) => [
      `"${r.periodLabel}"`,
      r.ordersCount,
      r.revenue,
      r.deliveryFee,
      r.cod,
      r.digital,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `HaatBazar_SalesReport_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const registeredCustomersCount = customersList?.length || 0;
  const ordersPerCustomerRatio =
    registeredCustomersCount > 0 ? orders.length / registeredCustomersCount : 0;

  return (
    <div className="space-y-6 viewport-padding-safe pb-24 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17231B] dark:text-slate-100 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#006B35] dark:text-emerald-400" />
            <span>{isBn ? 'রিপোর্ট ও অ্যানালিটিক্স' : 'Reports & Analytics'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            {isBn
              ? 'লাইভ বিক্রয়, কুরিয়ার চার্জ এবং পেমেন্ট রিপোর্ট দেখুন ও ডাউনলোড করুন।'
              : 'Analyze live sales performance, courier freight, and payment collections.'}
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={reportRows.length === 0}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#006B35] dark:text-emerald-300 font-semibold rounded-xl text-sm transition-colors border border-emerald-200 dark:border-emerald-800/60 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{isBn ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-[#006B35] hover:bg-[#005228] text-white font-medium rounded-xl text-sm transition-colors shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{isBn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {isBn ? 'মোট বিক্রয় (Gross)' : 'Gross Revenue'}
            </span>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-400 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#17231B] dark:text-slate-100 tabular-nums">
            {formatCurrency(totalGrossSales, adminLanguage)}
          </div>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-1 tabular-nums">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            {periodDelta !== null ? (
              <span>
                {periodDelta >= 0 ? '+' : ''}
                {formatLocalizedNumber(periodDelta, adminLanguage, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                % {isBn ? 'পূর্ববর্তী সময়ের তুলনায়' : 'vs previous period'}
              </span>
            ) : (
              <span>
                {isBn
                  ? `${formatLocalizedNumber(validOrders.length, adminLanguage)} টি কার্যকর অর্ডার থেকে`
                  : `From ${formatLocalizedNumber(validOrders.length, adminLanguage)} valid orders`}
              </span>
            )}
          </p>
        </div>

        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {isBn ? 'কুরিয়ার ডেলিভারি চার্জ' : 'Courier Freight Total'}
            </span>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#17231B] dark:text-slate-100 tabular-nums">
            {formatCurrency(totalDeliveryCharges, adminLanguage)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {isBn
              ? `${formatLocalizedNumber(couriers.filter((c) => c.isActive).length, adminLanguage)} টি সক্রিয় কুরিয়ার`
              : `Across ${formatLocalizedNumber(couriers.filter((c) => c.isActive).length, adminLanguage)} active couriers`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {isBn ? 'ক্যাশ অন ডেলিভারি' : 'Cash On Delivery'}
            </span>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-lg">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#17231B] dark:text-slate-100 tabular-nums">
            {formatCurrency(codRevenue, adminLanguage)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {formatLocalizedNumber(
              totalGrossSales > 0 ? Math.round((codRevenue / totalGrossSales) * 100) : 0,
              adminLanguage
            )}
            % {isBn ? 'মোট বিক্রয়ের' : 'of total revenue'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {isBn ? 'ডিজিটাল (bKash/Nagad)' : 'Digital (bKash/Nagad)'}
            </span>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 rounded-lg">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#17231B] dark:text-slate-100 tabular-nums">
            {formatCurrency(digitalRevenue, adminLanguage)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {formatLocalizedNumber(
              totalGrossSales > 0 ? Math.round((digitalRevenue / totalGrossSales) * 100) : 0,
              adminLanguage
            )}
            % {isBn ? 'অগ্রিম পেমেন্ট' : 'prepayments'}
          </p>
        </div>
      </div>

      {/* Breakdown Table */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-[#27392c] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-[#17231B] dark:text-slate-100 text-base">
            {isBn ? 'বিক্রয় ও আর্থিক বিবরণী' : 'Live Financial Statement'}
          </h2>
          <div className="flex gap-2 print:hidden">
            {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPeriod(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                  period === mode
                    ? 'bg-[#006B35] text-white'
                    : 'bg-slate-100 dark:bg-[#1a271e] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#223227]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-[#1a271e] border-b border-slate-200 dark:border-[#27392c] text-xs text-[#64748B] dark:text-slate-400 uppercase">
              <tr>
                <th className="py-3 px-4 font-semibold">{isBn ? 'সময়কাল' : 'Reporting Period'}</th>
                <th className="py-3 px-4 font-semibold">{isBn ? 'মোট অর্ডার' : 'Orders Count'}</th>
                <th className="py-3 px-4 font-semibold">{isBn ? 'মোট বিক্রয়' : 'Gross Sales'}</th>
                <th className="py-3 px-4 font-semibold">{isBn ? 'ডেলিভারি ফি' : 'Delivery Fees'}</th>
                <th className="py-3 px-4 font-semibold">{isBn ? 'COD সংগ্রহ' : 'COD Collected'}</th>
                <th className="py-3 px-4 font-semibold">{isBn ? 'ডিজিটাল পেমেন্ট' : 'Digital Prepayments'}</th>
                <th className="py-3 px-4 font-semibold text-right">
                  {isBn ? 'আনুমানিক মার্জিন (~১৫%)' : 'Est. Net Margin (~15%)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#27392c] tabular-nums">
              {reportRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    {isBn
                      ? 'এখনো কোনো অর্ডার রেকর্ড নেই। গ্রাহকরা অর্ডার করলে এখানে রিয়েল-টাইম আর্থিক হিসাব প্রদর্শিত হবে।'
                      : 'No orders recorded yet. Live financial metrics will appear here automatically as orders arrive.'}
                  </td>
                </tr>
              ) : (
                reportRows.map((row) => (
                  <tr key={row.periodKey} className="hover:bg-slate-50 dark:hover:bg-[#1a271e]">
                    <td className="py-3.5 px-4 font-bold text-[#17231B] dark:text-slate-100">
                      {row.periodLabel}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-slate-300">
                      {formatLocalizedNumber(row.ordersCount, adminLanguage)}{' '}
                      {isBn ? 'টি অর্ডার' : 'orders'}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(row.revenue, adminLanguage)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {formatCurrency(row.deliveryFee, adminLanguage)}
                    </td>
                    <td className="py-3.5 px-4 text-amber-700 dark:text-amber-400 font-medium">
                      {formatCurrency(row.cod, adminLanguage)}
                    </td>
                    <td className="py-3.5 px-4 text-purple-700 dark:text-purple-400 font-medium">
                      {formatCurrency(row.digital, adminLanguage)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-[#006B35] dark:text-emerald-400">
                      {formatCurrency(Math.round(row.revenue * 0.15), adminLanguage)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Courier Share & Customer Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <h3 className="font-bold text-[#17231B] dark:text-slate-100 text-sm mb-4">
            {isBn ? 'কুরিয়ার অনুযায়ী ডেলিভারি শেয়ার' : 'Courier Volume Share'}
          </h3>
          <div className="space-y-3">
            {couriers.map((courier) => {
              const assignedCount = orders.filter(
                (o) => o.assignedCourierName === courier.name
              ).length;
              const percent =
                orders.length > 0 ? Math.round((assignedCount / orders.length) * 100) : 0;
              return (
                <div key={courier.id}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1 tabular-nums">
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          courier.isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                      {isBn ? courier.nameBn : courier.name}
                    </span>
                    <span>
                      {formatLocalizedNumber(assignedCount, adminLanguage)}{' '}
                      {isBn ? 'টি' : 'orders'} ({formatLocalizedNumber(percent, adminLanguage)}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-[#1a271e] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#006B35] dark:bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
          <h3 className="font-bold text-[#17231B] dark:text-slate-100 text-sm mb-4">
            {isBn ? 'গ্রাহক ও অর্ডার পরিসংখ্যান' : 'Customer Acquisition & Density'}
          </h3>
          <div className="space-y-4 tabular-nums">
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#1a271e] rounded-xl">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isBn ? 'মোট নিবন্ধিত গ্রাহক' : 'Total Registered Customers'}
              </span>
              <span className="text-lg font-black text-[#006B35] dark:text-emerald-400">
                {formatLocalizedNumber(registeredCustomersCount, adminLanguage)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#1a271e] rounded-xl">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isBn ? 'গ্রাহকপ্রতি গড় অর্ডার' : 'Orders Per Customer Ratio'}
              </span>
              <span className="text-lg font-black text-[#17231B] dark:text-slate-100">
                {formatLocalizedNumber(ordersPerCustomerRatio, adminLanguage, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#1a271e] rounded-xl">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isBn ? 'গড় অর্ডার মূল্য (AOV)' : 'Average Order Value (AOV)'}
              </span>
              <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">
                {formatCurrency(
                  validOrders.length > 0 ? Math.round(totalGrossSales / validOrders.length) : 0,
                  adminLanguage
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
