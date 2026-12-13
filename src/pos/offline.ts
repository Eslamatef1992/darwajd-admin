import { api, ApiError, type Page } from '../api/client';
import type { Book, OrderDetail } from '../api/types';

/**
 * Book fairs often have weak internet. The POS keeps:
 *  - a local copy of the catalogue, so search and barcode scans work offline
 *  - a queue of sales made offline, synced when the connection comes back
 * Each sale carries a client_id, so a sale that is sent twice is stored once by the API.
 */

const CATALOGUE_KEY = 'darwajd.pos.catalogue';
const QUEUE_KEY = 'darwajd.pos.queue';

export interface SalePayload {
  client_id: string;
  offline?: boolean;
  created_at?: string;
  items: { book_id: number; quantity: number; unit_price?: string; line_discount?: string }[];
  discount?: string;
  customer?: { phone: string; name?: string | null; email?: string | null } | null;
  payments: { method: 'cash' | 'card'; amount: string; cash_given?: string; reference?: string | null }[];
}

export interface QueuedSale { payload: SalePayload; error?: string; attempts: number }

export function newClientId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function loadCatalogue(): { books: Book[]; savedAt: string | null } {
  try {
    return JSON.parse(localStorage.getItem(CATALOGUE_KEY) ?? '') as { books: Book[]; savedAt: string };
  } catch {
    return { books: [], savedAt: null };
  }
}

export function saveCatalogue(books: Book[]) {
  localStorage.setItem(CATALOGUE_KEY, JSON.stringify({ books, savedAt: new Date().toISOString() }));
}

/** Download every published book (100 per page). */
export async function fetchCatalogue(): Promise<Book[]> {
  const all: Book[] = [];
  for (let page = 1; page < 100; page++) {
    const r = await api<Page<Book>>('/admin/books', { query: { status: 'published', pageSize: 100, page, sort: 'title' } });
    all.push(...r.data);
    if (all.length >= r.total || r.data.length === 0) break;
  }
  saveCatalogue(all);
  return all;
}

export function getQueue(): QueuedSale[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function setQueue(q: QueuedSale[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  window.dispatchEvent(new Event('pos-queue'));
}
export function enqueue(payload: SalePayload) {
  setQueue([...getQueue(), { payload: { ...payload, offline: true, created_at: payload.created_at ?? new Date().toISOString() }, attempts: 0 }]);
}

export const isNetworkError = (e: unknown) => e instanceof ApiError && e.status === 0;

let syncing = false;
/** Send queued sales in order. Stops at the first network failure; keeps sales the API rejects for staff to see. */
export async function syncQueue(): Promise<{ synced: number; failed: number }> {
  if (syncing) return { synced: 0, failed: 0 };
  syncing = true;
  let synced = 0;
  let failed = 0;
  try {
    for (const item of getQueue()) {
      try {
        await api<OrderDetail>('/admin/pos/sales', { body: item.payload });
        setQueue(getQueue().filter((q) => q.payload.client_id !== item.payload.client_id));
        synced++;
      } catch (e) {
        if (isNetworkError(e)) break;
        failed++;
        setQueue(getQueue().map((q) => (q.payload.client_id === item.payload.client_id ? { ...q, attempts: q.attempts + 1, error: (e as Error).message } : q)));
      }
    }
  } finally {
    syncing = false;
  }
  return { synced, failed };
}
