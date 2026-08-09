import type { PriceEntry } from '../utils/cost';

export type PriceInput = {
  name: string;
  store: string;
  price: number;
  quantity: number;
  unit: PriceEntry['unit'];
};

async function call<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method,
    headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(data.message ?? `API respondeu ${res.status}`);
  return data as T;
}

export const pricesApi = {
  async list(): Promise<PriceEntry[]> {
    return (await call<{ items: PriceEntry[] }>('/api/prices')).items;
  },
  /** Mesmo ingrediente e loja: atualiza o preço. */
  save(input: PriceInput): Promise<PriceEntry> {
    return call<PriceEntry>('/api/prices', { method: 'POST', body: input });
  },
  async remove(id: string): Promise<void> {
    await call(`/api/prices/${id}`, { method: 'DELETE' });
  },
};
