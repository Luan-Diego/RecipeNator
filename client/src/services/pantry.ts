export type PantryItem = { id: string; name: string; quantity: string; expiresOn: string };

async function readError(res: Response): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string[]> };
  const first = data.errors ? Object.values(data.errors).flat()[0] : undefined;
  return new Error(first ?? data.message ?? 'Algo deu errado. Tente novamente.');
}

export const pantryApi = {
  async list(): Promise<{ items: PantryItem[]; max: number }> {
    const res = await fetch('/api/pantry');
    if (!res.ok) throw await readError(res);
    return (await res.json()) as { items: PantryItem[]; max: number };
  },
  async save(item: { name: string; quantity: string; expiresOn: string }): Promise<void> {
    const res = await fetch('/api/pantry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    if (!res.ok) throw await readError(res);
  },
  async remove(id: string): Promise<void> {
    const res = await fetch(`/api/pantry/${id}`, { method: 'DELETE' });
    if (!res.ok) throw await readError(res);
  },
};

/** Dias até a validade (negativo = vencido). null se não há validade. Compara só datas, no fuso do aparelho. */
export function daysUntil(expiresOn: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiresOn);
  if (!m) return null;
  const end = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function expiryLabel(days: number | null): string {
  if (days === null) return '';
  if (days < 0) return days === -1 ? 'Venceu ontem' : `Venceu há ${-days} dias`;
  if (days === 0) return 'Vence hoje';
  if (days === 1) return 'Vence amanhã';
  return `Vence em ${days} dias`;
}
