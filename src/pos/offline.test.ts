import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueue, getQueue, syncQueue, type SalePayload } from './offline';

const sale = (id: string): SalePayload => ({ client_id: id, items: [{ book_id: 1, quantity: 1 }], payments: [{ method: 'cash', amount: '3.500' }] });

describe('offline sales queue', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('marks queued sales as offline with the time they happened', () => {
    enqueue(sale('a1'));
    const [q] = getQueue();
    expect(q.payload.offline).toBe(true);
    expect(q.payload.created_at).toBeTruthy();
  });

  it('sends queued sales in order and removes them when saved', async () => {
    enqueue(sale('a1'));
    enqueue(sale('a2'));
    const sent: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)).client_id);
      return new Response(JSON.stringify({ id: 1 }), { status: 201 });
    });
    expect(await syncQueue()).toEqual({ synced: 2, failed: 0 });
    expect(sent).toEqual(['a1', 'a2']);
    expect(getQueue()).toHaveLength(0);
  });

  it('keeps everything when the network is still down', async () => {
    enqueue(sale('a1'));
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await syncQueue()).toEqual({ synced: 0, failed: 0 });
    expect(getQueue()).toHaveLength(1);
  });

  it('keeps a sale the server rejects, with the reason, and carries on', async () => {
    enqueue(sale('bad'));
    enqueue(sale('good'));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) =>
      JSON.parse(String(init?.body)).client_id === 'bad'
        ? new Response(JSON.stringify({ error: { code: 'payment_mismatch', message: 'x' } }), { status: 400 })
        : new Response('{}', { status: 201 }),
    );
    expect(await syncQueue()).toEqual({ synced: 1, failed: 1 });
    const q = getQueue();
    expect(q).toHaveLength(1);
    expect(q[0].payload.client_id).toBe('bad');
    expect(q[0].error).toBe('مجموع الدفعات لا يساوي الإجمالي');
  });
});
