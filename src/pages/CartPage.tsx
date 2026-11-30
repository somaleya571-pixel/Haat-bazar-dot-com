import React from 'react';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShieldCheck,
  Truck,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { calculateEffectivePrice, formatCurrency, formatLocalizedNumber } from '../utils/pricing';

export const CartPage: React.FC = () => {
  const {
    cart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    cartTotals,
    navigateTo,
    language,
    customer,
  } = useShop();

  const isFreeDelivery = cartTotals.qualifiesForFreeDelivery;
  const threshold = Math.max(0, cartTotals.freeDeliveryThreshold || 0);
  const remainingForFree = Math.max(0, threshold - cartTotals.subtotal);
  const freeProgressPct =
    threshold > 0 ? Math.min(100, Math.round((cartTotals.subtotal / threshold) * 100)) : 100;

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
              {language === 'bn' ? 'শপিং কার্ট (Shopping Cart)' : 'Shopping Cart'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400 tabular-nums">
              {language === 'bn'
                ? `কার্টে মোট ${formatLocalizedNumber(cart.length, language)} টি অনন্য পণ্য রয়েছে`
                : `Total ${formatLocalizedNumber(cart.length, language)} unique items in cart`}
            </p>
          </div>
        </div>

        {cart.length > 0 && (
          <button
            onClick={clearCart}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/60 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'সম্পূর্ণ কার্ট খালি করুন' : 'Clear Entire Cart'}</span>
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="bg-white dark:bg-[#141f17] rounded-3xl border border-gray-200 dark:border-[#27392c] p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400 mx-auto flex items-center justify-center">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">
              {language === 'bn' ? 'আপনার শপিং কার্ট খালি' : 'Your shopping cart is empty'}
            </h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
              {language === 'bn'
                ? 'খাঁটি ও প্রাকৃতিক দেশীয় পণ্য দেখতে এখনই আমাদের শপ ভিজিট করুন।'
                : 'Explore fresh, pure everyday essentials in our catalog.'}
            </p>
          </div>
          <button
            onClick={() => navigateTo('categories')}
            className="px-6 py-2.5 bg-[#007A3D] text-white rounded-xl text-xs font-bold shadow-md hover:bg-[#006030] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <span>{language === 'bn' ? 'পণ্য ব্রাউজ করুন' : 'Browse Products'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cart Items List */}
          <div className="lg:col-span-2 space-y-3">
            {/* Free Delivery Bar */}
            {cartTotals.allItemsFreeDelivery ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl p-3.5 border border-emerald-200 dark:border-emerald-800/60 text-xs flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'অভিনন্দন! আপনার কার্টের সকল পণ্যে স্বতন্ত্র ফ্রি ডেলিভারি সুবিধা সক্রিয় রয়েছে!'
                    : 'All items in your cart include Free Delivery!'}
                </span>
              </div>
            ) : cartTotals.freeDeliveryEnabled && threshold > 0 ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl p-3.5 border border-emerald-200 dark:border-emerald-800/60 text-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                    <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {isFreeDelivery
                        ? language === 'bn'
                          ? 'অভিনন্দন! আপনি পাচ্ছেন ফ্রি হোম ডেলিভারি!'
                          : 'Congratulations! You get Free Home Delivery!'
                        : language === 'bn'
                          ? `আর মাত্র ${formatCurrency(remainingForFree, language)} টাকার পণ্য যোগ করলেই ফ্রি ডেলিভারি!`
                          : `Add ${formatCurrency(remainingForFree, language)} more for Free Delivery!`}
                    </span>
                  </div>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                    {formatLocalizedNumber(freeProgressPct, language)}%
                  </span>
                </div>
                <div className="w-full bg-emerald-200/60 dark:bg-emerald-950 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-[#007A3D] h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${freeProgressPct}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 dark:bg-[#141f17] rounded-2xl p-3.5 border border-slate-200 dark:border-[#27392c] text-xs flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Truck className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'জেলা ও উপজেলা অনুযায়ী ডেলিভারি চার্জ প্রযোজ্য (ফ্রি ডেলিভারি ট্যাগযুক্ত পণ্যে চার্জ ফ্রি)।'
                    : 'Zone-based delivery applies by District & Upazila (items marked Free Delivery ship free).'}
                </span>
              </div>
            )}

            {/* Items */}
            <div className="divide-y divide-gray-100 dark:divide-[#27392c] bg-white dark:bg-[#141f17] rounded-2xl border border-gray-200 dark:border-[#27392c] overflow-hidden shadow-xs">
              {cart.map((item) => {
                const priceCalc = calculateEffectivePrice(
                  item.product.regularPrice,
                  item.product.discountPercentage,
                  item.product.discountStartDate,
                  item.product.discountEndDate
                );
                const itemTotal = priceCalc.effectivePrice * item.quantity;

                return (
                  <div key={item.productId} className="p-4 flex gap-3 sm:gap-4 items-center">
                    {/* Item Image */}
                    <div
                      onClick={() =>
                        navigateTo('product-details', { productId: item.productId })
                      }
                      className="w-18 h-18 sm:w-20 sm:h-20 rounded-xl bg-gray-50 dark:bg-[#1a271e] border border-gray-100 dark:border-[#27392c] p-2 shrink-0 cursor-pointer flex items-center justify-center"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>

                    {/* Meta */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          onClick={() =>
                            navigateTo('product-details', { productId: item.productId })
                          }
                          className="font-bold text-sm text-gray-900 dark:text-slate-100 truncate hover:text-[#007A3D] dark:hover:text-emerald-400 cursor-pointer"
                        >
                          {language === 'bn' ? item.product.nameBn : item.product.name}
                        </h3>
                        {item.product.isFreeDelivery && (
                          <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-[#007A3D] dark:text-emerald-400 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <Truck className="w-2.5 h-2.5" />
                            {language === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5">{item.product.unit}</p>

                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-xs text-gray-500 dark:text-slate-400">একক মূল্য:</span>
                        <span className="font-bold text-xs text-[#007A3D] dark:text-emerald-400">
                          {formatCurrency(priceCalc.effectivePrice, language)}
                        </span>
                        {priceCalc.isDiscountActive && priceCalc.effectivePrice < priceCalc.regularPrice && (
                          <span className="text-[11px] text-gray-400 dark:text-slate-500 line-through">
                            {formatCurrency(priceCalc.regularPrice, language)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quantity & Item Subtotal */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center border border-gray-300 dark:border-[#27392c] rounded-lg bg-gray-50 dark:bg-[#1a271e]">
                        <button
                          onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                          className="p-1 sm:p-1.5 text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#27392c] rounded-l-lg transition-colors cursor-pointer"
                          title="কমান"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="min-w-[2.25rem] px-1 text-center font-bold text-xs font-mono tabular-nums text-gray-900 dark:text-slate-100">
                          {formatLocalizedNumber(item.quantity, language)}
                        </span>
                        <button
                          onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                          className="p-1 sm:p-1.5 text-gray-600 dark:text-slate-300 hover:text-black dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#27392c] rounded-r-lg transition-colors cursor-pointer"
                          title="বাড়ান"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-gray-900 dark:text-slate-100 tabular-nums">
                          {formatCurrency(itemTotal, language)}
                        </span>
                        <button
                          onClick={() => removeFromCart(item.productId)}
                          className="text-gray-400 hover:text-rose-600 p-1 cursor-pointer"
                          title="পণ্যটি অপসারণ করুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cart Summary & Checkout */}
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
              <h2 className="font-bold text-base text-gray-900 dark:text-slate-100 border-b border-gray-100 dark:border-[#27392c] pb-3">
                {language === 'bn' ? 'অর্ডার সারাংশ (Order Summary)' : 'Order Summary'}
              </h2>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between text-gray-600 dark:text-slate-400">
                  <span>পণ্যের মূল্য (Subtotal):</span>
                  <span className="font-bold text-gray-900 dark:text-slate-100 tabular-nums">
                    {formatCurrency(cartTotals.subtotal, language)}
                  </span>
                </div>

                {cartTotals.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                    <span>কুপন ছাড় (Discount):</span>
                    <span>- {formatCurrency(cartTotals.couponDiscount, language)}</span>
                  </div>
                )}

                <div className="flex justify-between text-gray-600 dark:text-slate-400">
                  <div className="flex flex-col">
                    <span>ডেলিভারি চার্জ:</span>
                    <span className="text-[11px] text-gray-500 dark:text-slate-400">
                      {customer.district || (language === 'bn' ? 'ঢাকা' : 'Dhaka')}
                      {customer.upazila ? `, ${customer.upazila}` : ''} •{' '}
                      {language === 'bn'
                        ? cartTotals.shippingZoneLabelBn
                        : cartTotals.shippingZoneLabelEn}
                    </span>
                  </div>
                  <span
                    className={`font-bold tabular-nums ${
                      cartTotals.deliveryCharge === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-slate-100'
                    }`}
                  >
                    {cartTotals.deliveryCharge === 0
                      ? language === 'bn'
                        ? 'ফ্রি (FREE)'
                        : 'FREE'
                      : formatCurrency(cartTotals.deliveryCharge, language)}
                  </span>
                </div>

                <div className="pt-3 border-t border-gray-200 dark:border-[#27392c] flex justify-between items-baseline">
                  <span className="font-bold text-sm text-gray-900 dark:text-slate-100">সর্বমোট (Total):</span>
                  <span className="text-xl font-extrabold text-[#007A3D] dark:text-emerald-400 tabular-nums tracking-tight">
                    {formatCurrency(cartTotals.total, language)}
                  </span>
                </div>
              </div>

              <button
                onClick={() => navigateTo('checkout')}
                className="w-full py-3.5 bg-[#007A3D] hover:bg-[#006030] text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{language === 'bn' ? 'চেকআউটে এগিয়ে যান' : 'Proceed to Checkout'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 text-center text-[11px] text-gray-500 dark:text-slate-400 space-y-1">
                <p>✓ কোনো বাধ্যতামূলক অ্যাকাউন্ট তৈরি ছাড়াই সরাসরি অর্ডার করুন</p>
                <p>✓ ক্যাশ অন ডেলিভারি ও বিকাশ পেমেন্ট সুবিধা</p>
              </div>
            </div>

            <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl p-4 border border-emerald-100 dark:border-emerald-800/60 flex items-start gap-3 text-xs text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong>হাট বাজার গ্যারান্টি:</strong>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300/90 mt-0.5">
                  পণ্য গ্রহণ করার পর কোনো সমস্যা পেলে ৭ দিনের ভেতর সম্পূর্ণ রিফান্ড ও রিটার্ন পলিসি প্রযোজ্য।
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
