import { Product, ProductReview, ActivityLog } from '../types';
import { safeStorage } from './safeStorage';

export const UPLOADED_MEDIA_TOKENS_KEY = 'hb_uploaded_media_tokens';

export interface UploadedMediaRecord {
  url: string;
  cloudName: string;
  publicId?: string;
  deleteToken?: string;
  uploadedAt: string;
}

export function getRecordedMediaTokens(): Record<string, UploadedMediaRecord> {
  return safeStorage.getJSON<Record<string, UploadedMediaRecord>>(
    UPLOADED_MEDIA_TOKENS_KEY,
    {}
  );
}

export function recordUploadedMediaAsset(record: UploadedMediaRecord): void {
  if (!record.url) return;
  const current = getRecordedMediaTokens();
  current[record.url] = record;
  safeStorage.setJSON(UPLOADED_MEDIA_TOKENS_KEY, current);
}

export function collectProductImageUrls(product: Product | undefined): string[] {
  if (!product) return [];
  const all = [product.image, ...(Array.isArray(product.images) ? product.images : [])];
  return Array.from(new Set(all.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)));
}

export function collectOrphanProductUrls(
  targetProduct: Product | undefined,
  remainingProducts: Product[]
): string[] {
  const candidateUrls = collectProductImageUrls(targetProduct);
  if (candidateUrls.length === 0) return [];

  const activeUrls = new Set<string>();
  for (const prod of remainingProducts) {
    for (const url of collectProductImageUrls(prod)) {
      activeUrls.add(url);
    }
  }
  return candidateUrls.filter((url) => !activeUrls.has(url));
}

export function collectOrphanUrlsOnProductUpdate(
  oldProduct: Product | undefined,
  updatedProduct: Product,
  otherProducts: Product[]
): string[] {
  if (!oldProduct) return [];
  const oldUrls = collectProductImageUrls(oldProduct);
  const newUrls = new Set(collectProductImageUrls(updatedProduct));
  const otherUrls = new Set<string>();
  for (const prod of otherProducts) {
    if (prod.id === updatedProduct.id) continue;
    for (const url of collectProductImageUrls(prod)) {
      otherUrls.add(url);
    }
  }
  return oldUrls.filter((url) => !newUrls.has(url) && !otherUrls.has(url));
}

export async function deleteMediaAssetsForUrls(urls: string[]): Promise<string[]> {
  const uniqueUrls = Array.from(
    new Set(urls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0))
  );
  if (uniqueUrls.length === 0) return [];

  const tokensMap = getRecordedMediaTokens();
  const removedUrls: string[] = [];

  for (const url of uniqueUrls) {
    const record = tokensMap[url];
    if (record) {
      if (record.deleteToken && record.cloudName && typeof fetch === 'function') {
        try {
          const body = new URLSearchParams({ token: record.deleteToken });
          await fetch(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(record.cloudName)}/delete_by_token`,
            {
              method: 'POST',
              body,
            }
          );
        } catch {
          // Token may have expired or offline; continue removing local reference cleanly
        }
      }
      delete tokensMap[url];
      removedUrls.push(url);
    }
  }

  if (removedUrls.length > 0) {
    if (Object.keys(tokensMap).length === 0) {
      safeStorage.removeItem(UPLOADED_MEDIA_TOKENS_KEY);
    } else {
      safeStorage.setJSON(UPLOADED_MEDIA_TOKENS_KEY, tokensMap);
    }
  }

  return uniqueUrls;
}

export const CUSTOMER_UPLOADED_MEDIA_KEY = 'hb_customer_uploaded_urls';

export function getCustomerUploadedMediaUrls(): string[] {
  return safeStorage.getJSON<string[]>(CUSTOMER_UPLOADED_MEDIA_KEY, []);
}

export function recordCustomerUploadedMediaUrl(url: string): void {
  if (!url || !url.trim()) return;
  const current = getCustomerUploadedMediaUrls();
  if (!current.includes(url)) {
    safeStorage.setJSON(CUSTOMER_UPLOADED_MEDIA_KEY, [...current, url]);
  }
}

export function clearCustomerUploadedMediaUrls(): void {
  safeStorage.removeItem(CUSTOMER_UPLOADED_MEDIA_KEY);
}

export function purgeProductReviews(
  reviews: ProductReview[],
  productId: string
): ProductReview[] {
  return reviews.filter((r) => r.productId !== productId);
}

export function purgeProductActivityLogs(
  logs: ActivityLog[],
  productId: string,
  productNames: string[] = []
): ActivityLog[] {
  const cleanNames = productNames
    .map((n) => (n || '').trim())
    .filter((n) => n.length >= 2);

  return logs.filter((log) => {
    if (log.recordId === productId) return false;
    if (log.module === 'Products' && log.details) {
      if (log.details.includes(productId)) return false;
      if (cleanNames.some((name) => log.details.includes(name))) return false;
    }
    return true;
  });
}
