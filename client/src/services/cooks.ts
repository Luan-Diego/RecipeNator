export type Cook = {
  id: string;
  photoUrl: string;
  note: string;
  createdAt: string;
  user: { name: string };
  mine: boolean;
};

async function readError(res: Response): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { message?: string; errors?: Record<string, string[]> };
  const first = data.errors ? Object.values(data.errors).flat()[0] : undefined;
  return new Error(first ?? data.message ?? 'Algo deu errado. Tente novamente.');
}

const base = (slug: string) => `/api/recipes/${encodeURIComponent(slug)}/cooks`;

export const cooksApi = {
  async list(slug: string): Promise<{ count: number; items: Cook[] }> {
    const res = await fetch(base(slug));
    if (!res.ok) throw await readError(res);
    return (await res.json()) as { count: number; items: Cook[] };
  },
  async save(slug: string, photoUrl: string, note: string): Promise<void> {
    const res = await fetch(base(slug), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoUrl, note }),
    });
    if (!res.ok) throw await readError(res);
  },
  async remove(slug: string): Promise<void> {
    const res = await fetch(base(slug), { method: 'DELETE' });
    if (!res.ok) throw await readError(res);
  },
};
