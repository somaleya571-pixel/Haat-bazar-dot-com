import React from 'react';
import { Heart, ShoppingCart, Trash2, ArrowRight, ArrowLeft } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { calculateEffectivePrice, formatCurrency, formatLocalizedNumber } from '../utils/pricing';

export const SavedItemsPage: React.FC = () => {
  const {
    savedItems,
    products,
    toggleSavedItem,
    moveToCartFromSavedItems,
    moveAllToCartFromSavedItems,
    navigateTo,
    language,
  } = useShop();

  const savedProducts = products.filter((p) => savedItems.includes(p.id));

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="p-2 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-gray-100 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 cursor-pointer"
            aria-label={language === 'bn' ? 'হোমে ফিরুন' : 'Back to Home'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-slate-100">
              {language === 'bn' ? 'সংরক্ষিত পণ্য (Saved Items)' : 'Saved Items'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400 tabular-nums">
              {language === 'bn'
                ? `সংরক্ষিত প্রিয় পণ্য (${formatLocalizedNumber(savedProducts.length, language)} টি)`
                : `Saved items (${formatLocalizedNumber(savedProducts.length, language)} items)`}
            </p>
          </div>
        </div>

        {savedProducts.length > 0 && (
          <button
            type="button"
            onClick={() => moveAllToCartFromSavedItems(savedProducts.map((p) => p.id))}
            className="text-xs font-bold text-white bg-[#007A3D] px-3.5 py-2 rounded-xl hover:bg-[#006030] shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{language === 'bn' ? 'সব কার্টে নিন' : 'Move All to Cart'}</span>
          </button>
        )}
      </div>

      {savedProducts.length === 0 ? (
        <div className="bg-white dark:bg-[#141f17] rounded-3xl border border-gray-200 dark:border-[#27392c] p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-500 mx-auto flex items-center justify-center">
            <Heart className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">
              {language === 'bn'
                ? 'আপনার সংরক্ষিত পণ্যের তালিকা বর্তমানে খালি'
                : 'Your Saved Items list is empty'}
            </h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
              {language === 'bn'
                ? 'পণ্য ব্রাউজ করার সময় পছন্দের পণ্যের হার্ট আইকনে ক্লিক করে এখানে সংরক্ষণ করতে পারেন।'
                : 'Tap the heart icon on any product while browsing to keep it in Saved Items.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="px-5 py-2.5 bg-[#007A3D] text-white rounded-xl text-xs font-bold shadow-md hover:bg-[#006030] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <span>{language === 'bn' ? 'পণ্য ব্রাউজ করুন' : 'Browse Products'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedProducts.map((product) => {
            const priceCalc = calculateEffectivePrice(
              product.regularPrice,
              product.discountPercentage,
              product.discountStartDate,
              product.discountEndDate
            );
            return (
              <div
                key={product.id}
                className="bg-white dark:bg-[#141f17] rounded-2xl border border-gray-200 dark:border-[#27392c] p-4 flex gap-4 items-center justify-between shadow-xs hover:border-[#007A3D] transition-colors"
              >
                <div
                  onClick={() => navigateTo('product-details', { productId: product.id })}
                  className="w-20 h-20 rounded-xl bg-gray-50 dark:bg-[#1a271e] p-2 border border-gray-100 dark:border-[#27392c] shrink-0 cursor-pointer flex items-center justify-center"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {language === 'bn' ? product.categoryBn : product.category}
                  </span>
                  <h3
                    onClick={() => navigateTo('product-details', { productId: product.id })}
                    className="font-bold text-sm text-gray-900 dark:text-slate-100 truncate hover:text-[#007A3D] cursor-pointer mt-0.5"
                  >
                    {language === 'bn' ? product.nameBn : product.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-1 tabular-nums">
                    <span className="font-extrabold text-sm text-[#007A3D] dark:text-emerald-400">
                      {formatCurrency(priceCalc.effectivePrice, language)}
                    </span>
                    {priceCalc.isDiscountActive && priceCalc.effectivePrice < priceCalc.regularPrice && (
                      <span className="text-xs text-gray-400 line-through">
                        {formatCurrency(priceCalc.regularPrice, language)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 tabular-nums">{product.unit}</p>
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveToCartFromSavedItems(product.id)}
                    className="p-2 bg-[#007A3D] hover:bg-[#006030] text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                    title={language === 'bn' ? 'কার্টে যোগ করুন' : 'Move to Cart'}
                    aria-label={language === 'bn' ? 'কার্টে যোগ করুন' : 'Move to Cart'}
                  >
                    <ShoppingCart className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSavedItem(product.id)}
                    className="p-2 bg-gray-100 dark:bg-[#1a271e] hover:bg-rose-50 text-gray-500 hover:text-rose-600 rounded-xl transition-colors cursor-pointer"
                    title={language === 'bn' ? 'সংরক্ষিত তালিকা থেকে মুছুন' : 'Remove from Saved Items'}
                    aria-label={language === 'bn' ? 'সংরক্ষিত তালিকা থেকে মুছুন' : 'Remove from Saved Items'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
