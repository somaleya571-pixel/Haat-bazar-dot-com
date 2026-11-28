import { CustomerInfo, Order, SupportTicket } from '../types';

export type StoredCustomerInfo = CustomerInfo & { updatedAt?: string };

/**
 * Normalizes Bangladeshi mobile numbers so formats like +8801712-345678,
 * 8801712345678, and 01712345678 match reliably.
 */
export function normalizeCustomerPhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length === 13) {
    return digits.slice(2);
  }
  if (digits.startsWith('88') && digits.length === 13) {
    return digits.slice(2);
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `0${digits}`;
  }
  return digits;
}

export function isRealCustomerId(id?: string): id is string {
  return Boolean(id && id.trim() && id !== 'cust-current');
}

export function doesCustomerMatch(
  a: Partial<CustomerInfo>,
  b: Partial<CustomerInfo>
): boolean {
  if (isRealCustomerId(a.id) && isRealCustomerId(b.id) && a.id === b.id) {
    return true;
  }
  const phoneA = normalizeCustomerPhone(a.phone);
  const phoneB = normalizeCustomerPhone(b.phone);
  if (phoneA && phoneB && phoneA === phoneB) {
    return true;
  }
  return false;
}

export function upsertCustomerProfile(
  list: StoredCustomerInfo[],
  currentCustomer: StoredCustomerInfo,
  updated: Partial<StoredCustomerInfo>,
  options: { now?: number } = {}
): {
  nextCustomer: StoredCustomerInfo;
  nextList: StoredCustomerInfo[];
  resolvedId: string;
} {
  const now = options.now ?? Date.now();
  const nowIso = new Date(now).toISOString();
  const candidateId = isRealCustomerId(updated.id)
    ? updated.id
    : isRealCustomerId(currentCustomer.id)
      ? currentCustomer.id
      : undefined;
  const candidatePhone =
    updated.phone !== undefined ? updated.phone : currentCustomer.phone;

  // 1. Match existing directory entry by explicit real ID or normalized phone
  let existingIndex = candidateId
    ? list.findIndex((c) => isRealCustomerId(c.id) && c.id === candidateId)
    : -1;

  if (existingIndex < 0 && normalizeCustomerPhone(candidatePhone)) {
    const normalizedCandidatePhone = normalizeCustomerPhone(candidatePhone);
    existingIndex = list.findIndex(
      (c) => normalizeCustomerPhone(c.phone) === normalizedCandidatePhone
    );
  }

  const existing = existingIndex >= 0 ? list[existingIndex] : undefined;
  const resolvedId =
    (existing && isRealCustomerId(existing.id) ? existing.id : undefined) ||
    candidateId ||
    `CUST-${now}`;

  const merged: StoredCustomerInfo = {
    ...(existing || {}),
    ...currentCustomer,
    ...updated,
    id: resolvedId,
    status: updated.status || currentCustomer.status || existing?.status || 'Active',
    joinedDate:
      updated.joinedDate ||
      currentCustomer.joinedDate ||
      existing?.joinedDate ||
      new Date(now).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    totalOrders:
      updated.totalOrders ??
      existing?.totalOrders ??
      currentCustomer.totalOrders ??
      0,
    totalSpent:
      updated.totalSpent ??
      existing?.totalSpent ??
      currentCustomer.totalSpent ??
      0,
    lastOrderDate:
      updated.lastOrderDate ||
      existing?.lastOrderDate ||
      currentCustomer.lastOrderDate,
    avatar:
      updated.avatar !== undefined
        ? updated.avatar
        : currentCustomer.avatar || existing?.avatar,
    updatedAt: nowIso,
  };

  // Deduplicate if both a previous currentCustomer.id entry and a phone-matched entry existed
  const filtered = list.filter((c, idx) => {
    if (idx === existingIndex) return false;
    if (isRealCustomerId(candidateId) && c.id === candidateId && candidateId !== resolvedId) {
      return false;
    }
    return true;
  });

  const nextList =
    existingIndex >= 0
      ? (() => {
          const copy = [...list];
          copy[existingIndex] = merged;
          // Also remove any duplicate temp entry with candidateId != resolvedId
          return copy.filter(
            (c, idx) =>
              idx === existingIndex ||
              !(isRealCustomerId(candidateId) && c.id === candidateId && candidateId !== resolvedId)
          );
        })()
      : [merged, ...filtered];

  return {
    nextCustomer: merged,
    nextList,
    resolvedId,
  };
}

export function mergeRemoteCustomersWithLocal(
  localList: StoredCustomerInfo[],
  remoteList: StoredCustomerInfo[],
  deletedIds: string[]
): StoredCustomerInfo[] {
  const deletedSet = new Set(deletedIds.filter(Boolean));
  const byKey = new Map<string, StoredCustomerInfo>();

  const keyFor = (c: StoredCustomerInfo, fallbackIndex: number): string => {
    if (isRealCustomerId(c.id)) return `id:${c.id}`;
    const phone = normalizeCustomerPhone(c.phone);
    if (phone) return `phone:${phone}`;
    if (c.email?.trim()) return `email:${c.email.trim().toLowerCase()}`;
    return `idx:${fallbackIndex}`;
  };

  const applyRecord = (incoming: StoredCustomerInfo, idx: number) => {
    if (incoming.id && deletedSet.has(incoming.id)) return;
    const key = keyFor(incoming, idx);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, incoming);
      return;
    }
    const existingTs = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
    const incomingTs = incoming.updatedAt ? Date.parse(incoming.updatedAt) : 0;
    if (incomingTs >= existingTs) {
      byKey.set(key, {
        ...existing,
        ...incoming,
        avatar: incoming.avatar || existing.avatar,
      });
    } else {
      byKey.set(key, {
        ...incoming,
        ...existing,
        avatar: existing.avatar || incoming.avatar,
      });
    }
  };

  localList.forEach((c, idx) => applyRecord(c, idx));
  remoteList.forEach((c, idx) => applyRecord(c, idx + localList.length));

  return Array.from(byKey.values());
}

export function reconcileCustomersWithServer(
  localList: StoredCustomerInfo[],
  remoteList: StoredCustomerInfo[],
  options: {
    starterIds: Set<string>;
    deletedStarterIds: string[];
    pendingWrites?: Map<string, StoredCustomerInfo>;
  }
): {
  nextList: StoredCustomerInfo[];
  removedIds: string[];
} {
  const remoteIdSet = new Set(
    remoteList.map((c) => c.id).filter((id): id is string => isRealCustomerId(id))
  );
  const deletedStarterSet = new Set(options.deletedStarterIds.filter(Boolean));
  const pendingWrites = options.pendingWrites;
  const removedIds: string[] = [];

  const survivingLocal = localList.filter((c) => {
    const id = c.id;
    if (id && deletedStarterSet.has(id)) {
      removedIds.push(id);
      return false;
    }
    if (isRealCustomerId(id)) {
      const isStarter = options.starterIds.has(id);
      const isPending = Boolean(pendingWrites?.has(id));
      if (!isStarter && !isPending && !remoteIdSet.has(id)) {
        removedIds.push(id);
        return false;
      }
    }
    return true;
  });

  const pendingList: StoredCustomerInfo[] = pendingWrites
    ? Array.from(pendingWrites.values()).filter((p) => !p.id || !deletedStarterSet.has(p.id))
    : [];

  const nextList = mergeRemoteCustomersWithLocal(
    survivingLocal,
    [...remoteList, ...pendingList],
    options.deletedStarterIds
  );

  return { nextList, removedIds };
}

export function filterOrdersForCustomer(
  orders: Order[],
  customer: Partial<CustomerInfo>
): Order[] {
  const targetId = isRealCustomerId(customer.id) ? customer.id : '';
  const targetPhone = normalizeCustomerPhone(customer.phone);
  const targetEmail = (customer.email || '').trim().toLowerCase();

  if (!targetId && !targetPhone && !targetEmail) {
    return [];
  }

  return orders.filter((order) => {
    const orderCust = order.customer as Partial<CustomerInfo> | undefined;
    if (!orderCust) return false;
    const ordId = isRealCustomerId(orderCust.id) ? orderCust.id : '';
    const ordPhone = normalizeCustomerPhone(orderCust.phone);
    const ordEmail = (orderCust.email || '').trim().toLowerCase();

    if (targetId && ordId && targetId === ordId) return true;
    if (targetPhone && ordPhone && targetPhone === ordPhone) return true;
    if (!targetPhone && targetEmail && ordEmail && targetEmail === ordEmail) return true;
    return false;
  });
}

export function filterTicketsForCustomer(
  tickets: SupportTicket[],
  customer: Partial<CustomerInfo>
): SupportTicket[] {
  const targetPhone = normalizeCustomerPhone(customer.phone);
  const targetEmail = (customer.email || '').trim().toLowerCase();

  if (!targetPhone && !targetEmail) {
    return [];
  }

  return tickets.filter((ticket) => {
    const tPhone = normalizeCustomerPhone(ticket.customerPhone);
    const tEmail = (ticket.customerEmail || '').trim().toLowerCase();
    if (targetPhone && tPhone && targetPhone === tPhone) return true;
    if (!targetPhone && targetEmail && tEmail && targetEmail === tEmail) return true;
    return false;
  });
}
