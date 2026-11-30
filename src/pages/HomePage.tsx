import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Zap,
  Flame,
  Sparkles,
  ThumbsUp,
  ArrowRight,
  Clock,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ProductCard } from '../components/ProductCard';
import { INITIAL_CATEGORIES } from '../data/mockData';
import { calculateEffectivePrice, formatLocalizedNumber } from '../utils/pricing';
import {
  buildHomepageShowcase,
  generateDiscoverySeed,
  getProductRecencyMs,
} from '../utils/productDiscovery';

const PULL_TRIGGER_THRESHOLD = 48;
const PULL_MAX_OFFSET = 88;

export const HomePage: React.FC = () => {
  const {
    products,
    navigateTo,
    language,
    searchQuery,
    setSearchQuery,
    pageParams,
    refreshStoreData,
    isRefreshingStore,
  } = useShop();

  const isBn = language === 'bn';

  // Fresh seed on every load or pull-down so newly added & trending products surface cleanly
  const [refreshSeed, setRefreshSeed] = useState<number>(() => generateDiscoverySeed());

  // Real-time daily Flash Sale countdown timer until midnight
  const getTimeUntilMidnight = () => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
    return {
      hours: Math.floor(diffSec / 3600),
      minutes: Math.floor((diffSec % 3600) / 60),
      seconds: diffSec % 60,
    };
  };

  const [timeLeft, setTimeLeft] = useState(getTimeUntilMidnight);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(getTimeUntilMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync optional inbound search query from Header
  useEffect(() => {
    if (typeof pageParams.query === 'string') {
      setSearchQuery(pageParams.query);
    }
  }, [pageParams.query, setSearchQuery]);

  const triggerDynamicRefresh = useCallback(async () => {
    await refreshStoreData();
    setRefreshSeed(generateDiscoverySeed());
  }, [refreshStoreData]);

  const isRefreshingRef = useRef(isRefreshingStore);
  isRefreshingRef.current = isRefreshingStore;

  const triggerRefreshRef = useRef(triggerDynamicRefresh);
  triggerRefreshRef.current = triggerDynamicRefresh;

  // Global document-level Pull-Down Refresh so dragging down from anywhere at the top
  // (including over the hero banner, whitespace, or product grid) refreshes and loads new products.
  useEffect(() => {
    let startY: number | null = null;
    let startX: number | null = null;
    let pulling = false;
    let currentPull = 0;

    const getScrollTop = () =>
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    const isFormControl = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('input, textarea, select, option'));
    };

    const isInteractiveElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('input, textarea, select, option, button, a, label'));
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (isRefreshingRef.current || e.touches.length !== 1 || isFormControl(e.target)) {
        startY = null;
        return;
      }
      if (getScrollTop() <= 4) {
        startY = e.touches[0].clientY;
        startX = e.touches[0].clientX;
        pulling = false;
        currentPull = 0;
      } else {
        startY = null;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (startY === null || startX === null || isRefreshingRef.current) return;
      if (getScrollTop() > 4) {
        startY = null;
        pulling = false;
        currentPull = 0;
        return;
      }
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (dy > 8 && dy > dx) {
        pulling = true;
        if (e.cancelable) {
          e.preventDefault();
        }
        currentPull = Math.min(PULL_MAX_OFFSET, Math.round(dy * 0.5));
      } else if (dy <= 0 && pulling) {
        pulling = false;
        currentPull = 0;
      }
    };

    const handleTouchEnd = () => {
      if (startY === null) return;
      const shouldRefresh =
        pulling && currentPull >= PULL_TRIGGER_THRESHOLD && !isRefreshingRef.current;
      startY = null;
      startX = null;
      pulling = false;
      currentPull = 0;
      if (shouldRefresh) {
        void triggerRefreshRef.current();
      }
    };

    let pointerActive = false;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (isRefreshingRef.current || getScrollTop() > 4 || isInteractiveElement(e.target)) {
        pointerActive = false;
        startY = null;
        return;
      }
      pointerActive = true;
      startY = e.clientY;
      startX = e.clientX;
      pulling = false;
      currentPull = 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !pointerActive || startY === null || startX === null) return;
      if (getScrollTop() > 4) {
        pointerActive = false;
        startY = null;
        pulling = false;
        currentPull = 0;
        return;
      }
      const dy = e.clientY - startY;
      const dx = Math.abs(e.clientX - startX);
      if (dy > 14 && dy > dx) {
        pulling = true;
        currentPull = Math.min(PULL_MAX_OFFSET, Math.round(dy * 0.5));
      } else if (dy <= 0 && pulling) {
        pulling = false;
        currentPull = 0;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !pointerActive) return;
      const shouldRefresh =
        pulling && currentPull >= PULL_TRIGGER_THRESHOLD && !isRefreshingRef.current;
      pointerActive = false;
      startY = null;
      startX = null;
      pulling = false;
      currentPull = 0;
      if (shouldRefresh) {
        void triggerRefreshRef.current();
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    document.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
      document.removeEventListener('touchcancel', handleTouchEnd);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  const showcase = useMemo(
    () => buildHomepageShowcase(products, refreshSeed),
    [products, refreshSeed]
  );

  // Header search results (only shown if a query was submitted from top Header search bar)
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const headerSearchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return products
      .filter((product) => {
        const matchName = (product.name || '').toLowerCase().includes(trimmedQuery);
        const matchBn = (product.nameBn || '').toLowerCase().includes(trimmedQuery);
        const matchDesc = (product.description || '').toLowerCase().includes(trimmedQuery);
        const matchDescBn = (product.descriptionBn || '').toLowerCase().includes(trimmedQuery);
        const matchCat = (product.category || '').toLowerCase().includes(trimmedQuery);
        const matchCatBn = (product.categoryBn || '').toLowerCase().includes(trimmedQuery);
        return matchName || matchBn || matchDesc || matchDescBn || matchCat || matchCatBn;
      })
      .sort((a, b) => {
        const recencyDiff = getProductRecencyMs(b) - getProductRecencyMs(a);
        if (recencyDiff !== 0) return recencyDiff;
        const priceA = calculateEffectivePrice(
          a.regularPrice,
          a.discountPercentage,
          a.discountStartDate,
          a.discountEndDate
        ).effectivePrice;
        const priceB = calculateEffectivePrice(
          b.regularPrice,
          b.discountPercentage,
          b.discountStartDate,
          b.discountEndDate
        ).effectivePrice;
        return priceA - priceB;
      });
  }, [products, trimmedQuery]);

  const formatTimerDigits = (num: number) =>
    formatLocalizedNumber(String(num).padStart(2, '0'), language);

  const newArrivalsRef = useRef<HTMLElement | null>(null);
  const scrollToNewArrivals = () => {
    newArrivalsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6 pb-20 touch-pan-y select-none sm:select-auto">

      {/* HEADER SEARCH RESULTS (only when user searches from top bar, zero filter panels) */}
      {trimmedQuery && (
        <section className="space-y-3 bg-white dark:bg-[#141f17] rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-gray-200/90 dark:border-[#27392c] shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-[#27392c] pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100 tabular-nums">
                {isBn
                  ? `অনুসন্ধানের ফলাফল (${formatLocalizedNumber(headerSearchResults.length, language)})`
                  : `Search Results (${formatLocalizedNumber(headerSearchResults.length, language)})`}
              </h2>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                &ldquo;{searchQuery.trim()}&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-[#1a271e] hover:bg-gray-200 text-gray-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isBn ? 'বন্ধ করুন' : 'Clear'}</span>
            </button>
          </div>

          {headerSearchResults.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-bold text-gray-800 dark:text-slate-200">
                {isBn ? 'এই নামে কোনো পণ্য পাওয়া যায়নি' : 'No matching products found'}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 bg-[#007A3D] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {isBn ? 'সব পণ্য দেখুন' : 'Browse All Products'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {headerSearchResults.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* PRODUCT CATEGORIES GRID */}
      <section className="relative space-y-3 p-1">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.035] bg-center bg-no-repeat bg-contain"
          style={{ backgroundImage: `url('/assets/haat_bazar_official_logo.png')` }}
          aria-hidden="true"
        />

        <div className="relative flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100 tracking-tight">
              {isBn ? 'ক্যাটাগরি সমূহ (Explore Categories)' : 'Explore Categories'}
            </h2>
            <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400">
              {isBn
                ? 'বিভাগ অনুযায়ী আপনার প্রয়োজনীয় পণ্য বেছে নিন'
                : 'Browse fresh products by department'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void triggerDynamicRefresh()}
              disabled={isRefreshingStore}
              className="text-xs font-semibold text-gray-700 dark:text-slate-200 bg-white dark:bg-[#141f17] border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              title={isBn ? 'নতুন পণ্য খুঁজুন' : 'Discover New Products'}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#007A3D] ${isRefreshingStore ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">{isBn ? 'নতুন পণ্য' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('categories')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{isBn ? 'সব দেখুন' : 'View All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 sm:gap-3">
          {INITIAL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigateTo('categories', { category: cat.name })}
              className="p-2.5 sm:p-3 rounded-2xl border bg-white dark:bg-[#141f17] border-gray-200/80 dark:border-[#27392c] hover:border-[#007A3D] hover:shadow-sm transition-all flex flex-col items-center text-center group cursor-pointer"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-gray-50 dark:bg-[#1a271e] mb-2 p-0.5 border border-gray-100 dark:border-[#27392c] flex items-center justify-center group-hover:scale-105 transition-transform">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover rounded-lg"
                  loading="lazy"
                />
              </div>
              <span className="font-medium text-[11px] sm:text-xs text-gray-800 dark:text-slate-100 group-hover:text-[#007A3D] transition-colors leading-tight line-clamp-2">
                {isBn ? cat.nameBn : cat.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* CURATED HOME SHOWCASE SECTIONS */}
      {!trimmedQuery && (
        <>
          {/* FEATURED SPOTLIGHT (Newly Added + Rotated Popular & High-Discount) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100 tracking-tight">
                  {isBn ? 'সেরা ও নতুন আকর্ষণ (Featured Groceries)' : 'Featured Groceries'}
                </h2>
                <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400">
                  {isBn
                    ? 'সদ্য যুক্ত, জনপ্রিয় এবং সর্বোচ্চ ছাড়ের বাছাইকৃত পণ্যসমূহ'
                    : 'Newly added, popular, and top-discounted items picked fresh'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void triggerDynamicRefresh()}
                  disabled={isRefreshingStore}
                  className="text-xs font-bold text-[#007A3D] bg-emerald-50 hover:bg-emerald-100 border border-[#007A3D]/20 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStore ? 'animate-spin' : ''}`} />
                  <span>{isBn ? 'নতুন পণ্য খুঁজুন' : 'Discover New'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {showcase.featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>

          {/* NEW ARRIVALS (Prominent right after Featured / pull-down) */}
          {showcase.newArrivals.length > 0 && (
            <section ref={newArrivalsRef} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">
                      {isBn ? 'নতুন সংগৃহীত পণ্য (New Arrivals)' : 'New Arrivals'}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      {isBn
                        ? 'সদ্য খামার ও চাষীদের থেকে আসা এবং নতুন আপলোডকৃত টাটকা আইটেম'
                        : 'Freshly added and newly harvested items'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('categories')}
                  className="text-xs font-bold text-[#007A3D] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isBn ? 'সব দেখুন' : 'See more'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {showcase.newArrivals.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* FLASH SALE & TOP DISCOUNTS */}
          {showcase.flashAndDiscountProducts.length > 0 && (
            <section className="bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-emerald-500/10 rounded-3xl p-4 sm:p-6 border border-amber-200/80 dark:border-amber-900/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-xs">
                    <Zap className="w-5 h-5 fill-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-slate-100 tracking-tight">
                        {isBn
                          ? 'সর্বোচ্চ ডিসকাউন্ট ও ফ্ল্যাশ সেল'
                          : 'Top Discounts & Flash Sale'}
                      </h2>
                      <span className="bg-[#e11d48] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                        LIVE
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-slate-300">
                      {isBn
                        ? 'সর্বোচ্চ ছাড়যুক্ত এবং বিশেষ অফারের সেরা পণ্যসমূহ'
                        : 'Highest discounts available right now'}
                    </p>
                  </div>
                </div>

                {/* Countdown Clock with crisp tabular numerals */}
                <div className="flex items-center gap-1.5 self-start sm:self-auto bg-white/95 dark:bg-[#141f17] backdrop-blur-xs px-3 py-1.5 rounded-xl border border-amber-200 dark:border-[#27392c] shadow-xs tabular-nums">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 mr-1">
                    {isBn ? 'শেষ হতে বাকি:' : 'Ends in:'}
                  </span>
                  <span className="bg-gray-900 text-white font-mono font-bold text-xs px-2 py-0.5 rounded tabular-nums">
                    {formatTimerDigits(timeLeft.hours)}
                  </span>
                  <span className="font-bold text-gray-700 dark:text-slate-300">:</span>
                  <span className="bg-gray-900 text-white font-mono font-bold text-xs px-2 py-0.5 rounded tabular-nums">
                    {formatTimerDigits(timeLeft.minutes)}
                  </span>
                  <span className="font-bold text-gray-700 dark:text-slate-300">:</span>
                  <span className="bg-rose-600 text-white font-mono font-bold text-xs px-2 py-0.5 rounded tabular-nums">
                    {formatTimerDigits(timeLeft.seconds)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {showcase.flashAndDiscountProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* POPULAR PRODUCTS */}
          {showcase.popularProducts.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-orange-100 text-orange-600">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">
                      {isBn ? 'জনপ্রিয় পণ্য সমূহ' : 'Popular Products'}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      {isBn
                        ? 'গ্রাহকদের সবচেয়ে পছন্দের পণ্য তালিকা'
                        : 'Customer favorites and most requested items'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('categories')}
                  className="text-xs font-bold text-[#007A3D] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isBn ? 'সব দেখুন' : 'See more'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {showcase.popularProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* RECOMMENDED PRODUCTS */}
          {showcase.recommendedProducts.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-100 text-blue-600">
                    <ThumbsUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">
                      {isBn ? 'সুপারিশকৃত পণ্য' : 'Recommended Products'}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      {isBn
                        ? 'আপনার স্বাস্থ্য ও পরিবারের জন্য বিশেষজ্ঞদের বাছাই'
                        : 'Quality-verified picks for your family'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={scrollToNewArrivals}
                  className="text-xs font-bold text-[#007A3D] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isBn ? 'নতুন পণ্য দেখুন' : 'New arrivals'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {showcase.recommendedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}

          {/* ALL STORE PRODUCTS CATALOG */}
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-100 text-[#007A3D]">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 tabular-nums">
                    {isBn
                      ? `সকল পণ্য ক্যাটালগ (${formatLocalizedNumber(showcase.allCatalogProducts.length, language)})`
                      : `All Store Products (${formatLocalizedNumber(showcase.allCatalogProducts.length, language)})`}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-slate-400">
                    {isBn
                      ? 'স্টোরে থাকা সকল পণ্য একসাথে দেখুন'
                      : 'Complete collection of available products'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void triggerDynamicRefresh()}
                disabled={isRefreshingStore}
                className="text-xs font-bold text-[#007A3D] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStore ? 'animate-spin' : ''}`} />
                <span>{isBn ? 'রিফ্রেশ করুন' : 'Refresh'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {showcase.allCatalogProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
