import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { INITIAL_CATEGORIES } from '../data/mockData';
import { ProductCard } from '../components/ProductCard';
import { matchesCategoryFilter } from '../utils/productDiscovery';
import { formatLocalizedNumber } from '../utils/pricing';

export const CategoriesPage: React.FC = () => {
  const { products, pageParams, navigateTo, language } = useShop();

  const [activeCategory, setActiveCategory] = useState<string>(
    pageParams.category || 'all'
  );

  useEffect(() => {
    if (pageParams.category) {
      setActiveCategory(pageParams.category);
    }
  }, [pageParams.category]);

  const filteredProducts =
    activeCategory === 'all'
      ? products
      : products.filter((p) => matchesCategoryFilter(p, activeCategory));

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigateTo('home')}
            className="p-2 rounded-full border border-gray-200 dark:border-[#27392c] hover:bg-gray-100 dark:hover:bg-[#1a271e] text-gray-700 dark:text-slate-200 cursor-pointer"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-slate-100">
              {language === 'bn' ? 'সকল ক্যাটাগরি (All Categories)' : 'All Product Categories'}
            </h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {language === 'bn'
                ? `${formatLocalizedNumber(INITIAL_CATEGORIES.length, language)}টি সুনির্দিষ্ট ডিপার্টমেন্ট থেকে পণ্য বাছাই করুন`
                : `Browse through ${INITIAL_CATEGORIES.length} essential departments`}
            </p>
          </div>
        </div>
      </div>

      {/* Category Pills / Slider */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setActiveCategory('all')}
          className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-[#007A3D] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-[#27392c] hover:border-gray-300 dark:hover:border-emerald-700'
          }`}
        >
          {language === 'bn' ? 'সব পণ্য (All)' : 'All Products'} ({formatLocalizedNumber(products.length, language)})
        </button>

        {INITIAL_CATEGORIES.map((cat) => {
          const isSelected = activeCategory === cat.name;
          const count = products.filter((p) => matchesCategoryFilter(p, cat.name)).length;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.name)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-2 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#007A3D] text-white shadow-xs'
                  : 'bg-white dark:bg-[#141f17] text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D]'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{language === 'bn' ? cat.nameBn : cat.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-gray-100 dark:bg-[#1a271e] text-gray-500 dark:text-slate-400'
                }`}
              >
                {formatLocalizedNumber(count, language)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Category Cards Overview */}
      {activeCategory === 'all' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3">
          {INITIAL_CATEGORIES.map((cat) => {
            const count = products.filter((p) => matchesCategoryFilter(p, cat.name)).length;
            return (
              <div
                key={cat.id}
                onClick={() => setActiveCategory(cat.name)}
                className="bg-white dark:bg-[#141f17] rounded-2xl p-4 border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] hover:shadow-md transition-all cursor-pointer flex items-center gap-3.5 group"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 dark:bg-[#1a271e] shrink-0">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm text-gray-900 dark:text-slate-100 group-hover:text-[#007A3D] dark:group-hover:text-emerald-400 transition-colors truncate">
                    {language === 'bn' ? cat.nameBn : cat.name}
                  </h3>
                  <p className="text-xs text-gray-400 dark:text-slate-500 font-medium">{cat.name}</p>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold inline-block mt-0.5 tabular-nums">
                    {formatLocalizedNumber(count, language)} {language === 'bn' ? 'টি আইটেম' : 'items'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Products under Selected Category */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100">
              {activeCategory === 'all'
                ? language === 'bn'
                  ? 'উপলব্ধ সকল পণ্য'
                  : 'Available Products'
                : language === 'bn'
                ? `${activeCategory} বিভাগের পণ্য`
                : `Products in ${activeCategory}`}
            </h2>
            <span className="text-xs bg-gray-100 dark:bg-[#1a271e] text-gray-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-mono tabular-nums">
              {formatLocalizedNumber(filteredProducts.length, language)}
            </span>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-[#141f17] rounded-2xl border border-gray-200 dark:border-[#27392c] p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400 mx-auto flex items-center justify-center text-xl">
              📦
            </div>
            <h3 className="font-bold text-gray-800 dark:text-slate-100 text-base">এই ক্যাটাগরিতে কোনো পণ্য নেই</h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
              নতুন স্টক খুব শীঘ্রই যুক্ত করা হবে। অন্য কোনো বিভাগ দেখুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
