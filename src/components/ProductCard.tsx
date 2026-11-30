import React from 'react';
import { Heart, ShoppingCart, Star, Calendar, CheckCircle, Truck } from 'lucide-react';
import { Product } from '../types';
import { useShop } from '../context/ShopContext';
import {
  calculateEffectivePrice,
  formatCurrency,
  formatLocalizedNumber,
  isProductExpired,
  getDaysUntilExpiry,
} from '../utils/pricing';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigateTo, language, addToCart, isInSavedItems, toggleSavedItem } = useShop();

  const priceInfo = calculateEffectivePrice(
    product.regularPrice,
    product.discountPercentage,
    product.discountStartDate,
    product.discountEndDate
  );

  const isExpired = isProductExpired(product.expiryDate);
  const daysLeft = getDaysUntilExpiry(product.expiryDate);
  const inSavedItems = isInSavedItems(product.id);

  const handleCardClick = () => {
    navigateTo('product-details', { productId: product.id });
  };

  return (
    <div className="group bg-white dark:bg-[#141f17] rounded-2xl border border-gray-200/90 dark:border-[#27392c] hover:border-[#007A3D]/60 dark:hover:border-emerald-500/60 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden relative">
      {/* Discount Badge */}
      {priceInfo.isDiscountActive && priceInfo.discountPercentage > 0 && (
        <span className="absolute top-2.5 left-2.5 z-10 bg-[#e11d48] text-white text-[11px] font-extrabold tabular-nums px-2 py-0.5 rounded-md shadow-xs">
          -{formatLocalizedNumber(priceInfo.discountPercentage, language)}% {language === 'bn' ? 'ছাড়' : 'OFF'}
        </span>
      )}

      {/* Save Item Button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          toggleSavedItem(product.id);
        }}
        className={`absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full backdrop-blur-xs transition-colors shadow-xs cursor-pointer ${
          inSavedItems
            ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
            : 'bg-white/90 dark:bg-[#1a271e]/90 text-gray-500 dark:text-slate-300 hover:text-rose-500 hover:bg-white dark:hover:bg-[#223227]'
        }`}
        aria-label={language === 'bn' ? 'সংরক্ষিত পণ্যে যোগ বা অপসারণ করুন' : 'Toggle Saved Items'}
        title={language === 'bn' ? 'সংরক্ষিত পণ্য' : 'Save Item'}
      >
        <Heart className={`w-4 h-4 ${inSavedItems ? 'fill-rose-500' : ''}`} />
      </button>

      {/* Image Container */}
      <div
        onClick={handleCardClick}
        className="w-full aspect-square bg-gray-50/70 dark:bg-[#1a271e] p-3 flex items-center justify-center cursor-pointer overflow-hidden relative"
      >
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        {/* Subtle watermark logo behind product images */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.03] flex items-center justify-center">
          <img
            src="/assets/haat_bazar_official_logo.png"
            alt=""
            className="w-3/4 object-contain"
          />
        </div>
      </div>

      {/* Card Content */}
      <div className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          {/* Category & Free Delivery Tags */}
          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full inline-block">
              {language === 'bn' ? product.categoryBn : product.category}
            </span>
            {product.isFreeDelivery && (
              <span className="text-[10px] font-bold text-white bg-[#007A3D] px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <Truck className="w-2.5 h-2.5" />
                <span>{language === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}</span>
              </span>
            )}
          </div>

          {/* Product Name */}
          <h3
            onClick={handleCardClick}
            className="font-bold text-gray-900 dark:text-slate-100 text-sm line-clamp-2 cursor-pointer hover:text-[#007A3D] dark:hover:text-emerald-400 transition-colors leading-snug"
            title={language === 'bn' ? product.nameBn : product.name}
          >
            {language === 'bn' ? product.nameBn : product.name}
          </h3>

          {/* Unit / Weight */}
          <p className="text-[11px] text-gray-600 dark:text-slate-400 mt-0.5 tabular-nums">{product.unit}</p>

          {/* Expiry Date Display */}
          <div className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-slate-400 mt-1.5 tabular-nums">
            <Calendar className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {language === 'bn' ? 'মেয়াদ:' : 'Exp:'}{' '}
              {new Date(product.expiryDate).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
                month: 'short',
                year: 'numeric',
              })}
            </span>
            {daysLeft <= 30 && !isExpired && (
              <span className="text-amber-600 dark:text-amber-400 font-bold ml-1 tabular-nums">
                ({formatLocalizedNumber(daysLeft, language)} {language === 'bn' ? 'দিন বাকি' : 'days left'})
              </span>
            )}
            {isExpired && (
              <span className="text-red-600 dark:text-rose-400 font-bold ml-1">
                ({language === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Expired'})
              </span>
            )}
          </div>

          {/* Rating */}
          <div className="flex items-center gap-1.5 mt-2 tabular-nums">
            <div className="flex items-center text-amber-500">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="text-xs font-bold text-gray-800 dark:text-slate-200 ml-1 tabular-nums">
                {formatLocalizedNumber(product.rating, language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              </span>
            </div>
            <span className="text-[11px] text-gray-500 dark:text-slate-400 tabular-nums">
              ({formatLocalizedNumber(product.reviewCount, language)})
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-0.5 ml-auto">
              <CheckCircle className="w-3 h-3" />
              <span>{language === 'bn' ? 'খাঁটি' : 'Pure'}</span>
            </span>
          </div>
        </div>

        {/* Price & Action Button */}
        <div className="pt-3 mt-2 border-t border-gray-100 dark:border-[#27392c] flex items-center justify-between gap-2">
          <div className="flex flex-col tabular-nums">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-extrabold text-[#007A3D] dark:text-emerald-400 tabular-nums tracking-tight">
                {formatCurrency(priceInfo.effectivePrice, language)}
              </span>
              {priceInfo.isDiscountActive && priceInfo.effectivePrice < priceInfo.regularPrice && (
                <span className="text-xs text-gray-400 line-through tabular-nums">
                  {formatCurrency(priceInfo.regularPrice, language)}
                </span>
              )}
            </div>
            {priceInfo.savings > 0 && (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                {language === 'bn'
                  ? `সাশ্রয় ${formatCurrency(priceInfo.savings, language)}`
                  : `Save ${formatCurrency(priceInfo.savings, language)}`}
              </span>
            )}
          </div>

          {/* Add to Cart Button */}
          <button
            onClick={() => addToCart(product, 1)}
            disabled={product.stock <= 0 || isExpired}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs ${
              product.stock <= 0 || isExpired
                ? 'bg-gray-200 dark:bg-slate-800 text-gray-400 dark:text-slate-500 cursor-not-allowed'
                : 'bg-[#007A3D] hover:bg-[#006030] text-white hover:scale-102 active:scale-95 cursor-pointer'
            }`}
            title={language === 'bn' ? 'কার্টে যুক্ত করুন' : 'Add to Cart'}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {language === 'bn' ? 'কার্টে নিন' : 'Add'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
