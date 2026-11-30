import { Product } from '../types';
import { calculateEffectivePrice } from './pricing';

export type ProductWithTimestamps = Product & {
  createdAt?: string;
  updatedAt?: string;
};

export interface HomepageShowcase {
  featuredProducts: Product[];
  flashAndDiscountProducts: Product[];
  popularProducts: Product[];
  newArrivals: Product[];
  recommendedProducts: Product[];
  allCatalogProducts: Product[];
}

export function generateDiscoverySeed(): number {
  return Math.floor(Math.random() * 2_147_483_646) + 1;
}

export function getProductRecencyMs(product: ProductWithTimestamps): number {
  const iso = product.createdAt || product.updatedAt;
  if (iso) {
    const ms = Date.parse(iso);
    if (!Number.isNaN(ms)) return ms;
  }
  const match = /^hb-prod-(\d{10,})$/.exec(product.id || '');
  if (match) return Number(match[1]);
  return 0;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic per-(seed, salt, id) shuffle so that:
 * - Each browser refresh/reload produces a fresh product order
 * - Re-renders within the same page view (e.g. countdown ticks, cart updates) remain stable
 */
export function seededShuffle<T extends { id: string }>(
  items: T[],
  seed: number,
  salt: string = 'default'
): T[] {
  return [...items]
    .map((item) => ({
      item,
      score: hashString(`${seed}:${salt}:${item.id}`),
    }))
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.item);
}

export function sortByNewestFirst<T extends ProductWithTimestamps>(items: T[]): T[] {
  return [...items].sort((a, b) => getProductRecencyMs(b) - getProductRecencyMs(a));
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function buildHomepageShowcase(
  products: ProductWithTimestamps[],
  refreshSeed: number,
  now: Date = new Date()
): HomepageShowcase {
  // Prioritize in-stock/available products first without ever hiding admin-added products
  const available = products.filter((p) => p.isAvailable !== false);
  const pool = available.length > 0 ? available : products;

  const newestSorted = sortByNewestFirst(pool);
  const customNewest = newestSorted.filter((p) => getProductRecencyMs(p) > 0);

  // Active discount metrics computed once per showcase build
  const discountMap = new Map<
    string,
    { active: boolean; pct: number; savings: number }
  >();
  for (const p of pool) {
    const calc = calculateEffectivePrice(
      p.regularPrice,
      p.discountPercentage,
      p.discountStartDate,
      p.discountEndDate,
      now
    );
    discountMap.set(p.id, {
      active: calc.isDiscountActive && calc.discountPercentage > 0,
      pct: calc.discountPercentage,
      savings: calc.savings,
    });
  }

  // 1. High-Discount & Flash Sale Products:
  //    Always highlights genuinely active discounts (sorted highest % first with per-refresh rotation among tiers)
  //    plus explicit flash sale items so high-discount products always surface on refresh.
  const discountedOrFlash = pool.filter((p) => {
    const d = discountMap.get(p.id);
    return Boolean(d?.active || p.isFlashSale);
  });

  const sortedDiscounts = [...discountedOrFlash].sort((a, b) => {
    const da = discountMap.get(a.id);
    const db = discountMap.get(b.id);
    const pctA = da?.active ? da.pct : 0;
    const pctB = db?.active ? db.pct : 0;
    // Group high discounts (>=15%, 1-14%, 0%) so top deals always appear, while rotating within each tier per refresh
    const tierA = pctA >= 20 ? 3 : pctA >= 10 ? 2 : pctA > 0 ? 1 : 0;
    const tierB = pctB >= 20 ? 3 : pctB >= 10 ? 2 : pctB > 0 ? 1 : 0;
    if (tierB !== tierA) return tierB - tierA;
    if (pctB !== pctA && Math.abs(pctB - pctA) >= 5) return pctB - pctA;
    const hashA = hashString(`${refreshSeed}:flash:${a.id}`);
    const hashB = hashString(`${refreshSeed}:flash:${b.id}`);
    return hashA - hashB;
  });

  const flashAndDiscountProducts = dedupeById([
    ...sortedDiscounts,
    ...seededShuffle(pool, refreshSeed, 'flash-fill'),
  ]).slice(0, 8);

  // 2. Popular Products:
  //    All `isPopular` items (plus top-rated products if needed), freshly shuffled on each refresh.
  const markedPopular = pool.filter((p) => p.isPopular);
  const topRatedFallback = pool.filter((p) => !p.isPopular && p.rating >= 4.7);
  const popularProducts = dedupeById([
    ...seededShuffle(markedPopular, refreshSeed, 'popular'),
    ...seededShuffle(topRatedFallback, refreshSeed, 'popular-fallback'),
    ...seededShuffle(pool, refreshSeed, 'popular-fill'),
  ]).slice(0, 8);

  // 3. Featured Products (Refresh Spotlight):
  //    Combines newest added admin products + rotated high-discount + rotated popular items so
  //    refreshing the page immediately highlights popular, high-discount, and newly added items.
  const highDiscountSpotlight = sortedDiscounts.filter(
    (p) => (discountMap.get(p.id)?.pct || 0) > 0
  );
  const featuredProducts = dedupeById([
    ...customNewest.slice(0, 3),
    ...seededShuffle(highDiscountSpotlight, refreshSeed, 'featured-discount').slice(0, 3),
    ...seededShuffle(markedPopular, refreshSeed, 'featured-popular').slice(0, 3),
    ...seededShuffle(pool, refreshSeed, 'featured-rest'),
  ]).slice(0, 8);

  // 4. New Arrivals:
  //    Guarantees newly added admin products (by timestamp) appear first, plus `isNewArrival` & high-stock items.
  const explicitNew = pool.filter((p) => p.isNewArrival || p.stock > 100);
  const newArrivals = dedupeById([
    ...customNewest,
    ...seededShuffle(explicitNew, refreshSeed, 'new-arrivals'),
    ...seededShuffle(pool, refreshSeed, 'new-fill'),
  ]).slice(0, 8);

  // 5. Recommended Products:
  const markedRecommended = pool.filter((p) => p.isRecommended);
  const recommendedProducts = dedupeById([
    ...seededShuffle(markedRecommended, refreshSeed, 'recommended'),
    ...seededShuffle(highDiscountSpotlight, refreshSeed, 'rec-discount'),
    ...seededShuffle(pool, refreshSeed, 'rec-fill'),
  ]).slice(0, 8);

  // 6. Complete Catalog (Never drops any added product, prioritizes newest + popular/high-discount rotated per refresh)
  const allCatalogProducts = dedupeById([
    ...customNewest,
    ...seededShuffle(
      products.filter((p) => !customNewest.some((c) => c.id === p.id)),
      refreshSeed,
      'catalog-all'
    ),
  ]);

  return {
    featuredProducts,
    flashAndDiscountProducts,
    popularProducts,
    newArrivals,
    recommendedProducts,
    allCatalogProducts,
  };
}

const CATEGORY_ALIAS_GROUPS: Record<string, string[]> = {
  'Fresh Vegetables & Fruits': ['vegetables', 'fruits', 'vegetable', 'fruit', 'সবজি', 'ফল', 'টাটকা'],
  'Rice, Dal & Grains': ['rice', 'rice and pulses', 'dal', 'grains', 'চাল', 'ডাল', 'খাদ্যশস্য'],
  'Cooking Oil & Ghee': ['oil', 'ghee', 'mustard oil', 'cooking oil', 'তেল', 'ঘি'],
  'Spices & Masala': ['spices', 'spice', 'masala', 'tea', 'coffee', 'মসলা', 'চা'],
  'Dairy & Farm Eggs': ['dairy products', 'dairy', 'milk', 'egg', 'eggs', 'দুধ', 'ডিম', 'দুগ্ধজাত'],
  'Honey & Jaggery': ['honey', 'jaggery', 'patali', 'gur', 'মধু', 'গুড়', 'পাটালি'],
  'Fresh Fish & Meat': ['fish', 'meat', 'মাছ', 'মাংস'],
  'Tea, Coffee & Beverages': ['tea', 'coffee', 'beverage', 'beverages', 'চা', 'কফি', 'পানীয়'],
  'Snacks & Bakery': ['food products', 'snacks', 'bakery', 'jaggery', 'পাটালি', 'গুড়', 'স্ন্যাকস'],
  'Household & Cleaning': ['household products', 'household', 'cleaning', 'daily necessities', 'গৃহস্থালি', 'নিত্যপ্রয়োজনীয়'],
};

export function matchesCategoryFilter(product: Product, categoryFilter: string): boolean {
  const normalizedFilter = (categoryFilter || '').trim().toLowerCase();
  if (!normalizedFilter || normalizedFilter === 'all') return true;

  const prodCat = (product.category || '').trim().toLowerCase();
  const prodCatBn = (product.categoryBn || '').trim().toLowerCase();

  if (prodCat === normalizedFilter || prodCatBn === normalizedFilter) {
    return true;
  }

  const aliases = CATEGORY_ALIAS_GROUPS[categoryFilter] || [];
  if (aliases.some((alias) => prodCat.includes(alias) || prodCatBn.includes(alias))) {
    return true;
  }

  // Also check Grocery/Honey when browsing Food/All
  if (normalizedFilter === 'grocery' && prodCat === 'grocery') return true;
  return false;
}
