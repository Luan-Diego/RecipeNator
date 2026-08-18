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

export const REASONS: [string, string][] = [
  ['spam', 'Spam ou propaganda'],
  ['ofensivo', 'Conteúdo ofensivo'],
  ['copia', 'Cópia de outra receita ou foto sem crédito'],
  ['incorreto', 'Informação incorreta ou perigosa'],
  ['outro', 'Outro motivo'],
];
export const reasonLabel = (key: string) => REASONS.find(([k]) => k === key)?.[1] ?? key;

export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type AdminReport = {
  id: string;
  kind: 'recipe' | 'review' | 'cook';
  reason: string;
  note: string;
  status: ReportStatus;
  createdAt: string;
  reporter: string;
  recipe: { id: string; title: string; slug: string; hidden: boolean } | null;
  review: { id: string; comment: string; rating: number } | null;
  cook: { id: string; photoUrl: string; note: string } | null;
};
export type AdminRecipe = {
  id: string;
  title: string;
  slug: string;
  source: string;
  imageUrl: string;
  imageCredit: string;
  hidden: boolean;
  featured: boolean;
  author: string | null;
};
export type AdminStats = {
  recipes: number;
  userRecipes: number;
  hidden: number;
  users: number;
  reviews: number;
  openReports: number;
  photoUpload: boolean;
};

export const reportsApi = {
  send(kind: 'recipe' | 'review' | 'cook', targetId: string, reason: string, note: string) {
    return call('/api/reports', { method: 'POST', body: { kind, targetId, reason, note } });
  },
};

export const adminApi = {
  stats: () => call<AdminStats>('/api/admin/stats'),
  async reports(status: ReportStatus) {
    return (await call<{ items: AdminReport[] }>(`/api/admin/reports?status=${status}`)).items;
  },
  setReportStatus: (id: string, status: ReportStatus) =>
    call(`/api/admin/reports/${id}`, { method: 'PATCH', body: { status } }),
  deleteReview: (id: string) => call(`/api/admin/reviews/${id}`, { method: 'DELETE' }),
  deleteCook: (id: string) => call(`/api/admin/cooks/${id}`, { method: 'DELETE' }),
  async recipes(q: string, filter: string) {
    const params = new URLSearchParams({ filter });
    if (q) params.set('q', q);
    return (await call<{ items: AdminRecipe[] }>(`/api/admin/recipes?${params}`)).items;
  },
  patchRecipe: (id: string, body: { hidden?: boolean; featured?: boolean }) =>
    call(`/api/admin/recipes/${id}`, { method: 'PATCH', body }),
  deleteRecipe: (id: string) => call(`/api/admin/recipes/${id}`, { method: 'DELETE' }),
  setPhoto: (id: string, url: string, credit: string, creditUrl: string) =>
    call<{ imageUrl: string }>(`/api/admin/recipes/${id}/photo`, { method: 'POST', body: { url, credit, creditUrl } }),
};
