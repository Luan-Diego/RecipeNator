import type { Diet, RecipeCardData, RecipeDetail, RecipePage } from '../types';
import { optimizeImage } from '../utils/image';
import { plateFor } from '../utils/plate';

export const categoryList = [
  { slug: 'doces-e-sobremesas', name: 'Doces e sobremesas' },
  { slug: 'almoco-e-jantar', name: 'Almoço e jantar' },
  { slug: 'cafe-da-manha-e-brunch', name: 'Café da manhã e brunch' },
  { slug: 'lanches-e-petiscos', name: 'Lanches e petiscos' },
  { slug: 'massas-e-pizzas', name: 'Massas e pizzas' },
];

export const categoryName = (slug: string) => categoryList.find((c) => c.slug === slug)?.name ?? slug;

const warmTints = ['#F8DFB4', '#F3C9B8', '#F6D3C4', '#F2D9B6', '#EFC9B0', '#F7E1AE', '#F4D7BD', '#F3E0B5'];
const greenTint = '#CFE3BF';

type ApiRecipe = {
  _id: string;
  slug: string;
  title: string;
  category: string;
  cuisine?: string;
  diets?: string[];
  imageUrl?: string;
  ratingAvg?: number;
  ratingCount?: number;
  prepMinutes?: number;
  why?: string;
};

type ApiList = { items: ApiRecipe[]; page: number; limit: number; total: number };

export type RecipeQuery = {
  category?: string;
  diet?: 'vegetariana' | 'vegana';
  cuisine?: string;
  tag?: string;
  q?: string;
  featured?: boolean;
  maxMinutes?: number;
  sort?: 'title' | 'recent' | 'featured';
  page?: number;
  limit?: number;
};

export type Facet = { name: string; count: number };

export async function fetchDiscover(): Promise<{ cuisines: Facet[]; tags: Facet[] }> {
  const res = await fetch('/api/discover');
  if (!res.ok) throw new Error(`API respondeu ${res.status}`);
  return (await res.json()) as { cuisines: Facet[]; tags: Facet[] };
}

/** 45 -> "45 min"; 90 -> "1h30". */
export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`;
}

export function dietOf(diets: string[] = []): Diet | undefined {
  return diets.includes('vegana') ? 'vegana' : diets.includes('vegetariana') ? 'vegetariana' : undefined;
}

function toCard(r: ApiRecipe, index: number, plant: boolean): RecipeCardData {
  const diet = dietOf(r.diets);
  return {
    id: r._id,
    slug: r.slug,
    title: r.title,
    meta: [r.cuisine, categoryName(r.category)].filter(Boolean).join(' · '),
    diet,
    imageUrl: r.imageUrl ? optimizeImage(r.imageUrl) : undefined,
    plate: r.imageUrl ? undefined : plateFor(r.slug, diet, r.category),
    time: r.prepMinutes ? formatMinutes(r.prepMinutes) : undefined,
    why: r.why,
    rating: r.ratingCount ? (r.ratingAvg ?? 0).toFixed(1).replace('.', ',') : undefined,
    bg: plant ? greenTint : warmTints[index % warmTints.length],
  };
}

/** Converte itens da API em dados de card (usado também pelos favoritos). */
export function mapCards(items: ApiRecipe[], plant = false): RecipeCardData[] {
  return items.map((r, i) => toCard(r, i, plant));
}

export type NewRecipe = {
  title: string;
  category: string;
  cuisine?: string;
  diets: ('vegetariana' | 'vegana')[];
  tags: string[];
  ingredients: { name: string; measure: string }[];
  steps: string[];
  imageUrl?: string;
  prepMinutes?: number;
};

/** Publica uma receita (exige login). Devolve o slug da nova receita. */
export async function createRecipe(recipe: NewRecipe): Promise<{ slug: string }> {
  const res = await fetch('/api/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(recipe),
  });
  const data = (await res.json().catch(() => ({}))) as {
    slug?: string;
    message?: string;
    errors?: Record<string, string[]>;
  };
  if (!res.ok || !data.slug) {
    const first = data.errors ? Object.values(data.errors).flat()[0] : undefined;
    throw new Error(first ?? data.message ?? 'Não foi possível publicar a receita.');
  }
  return { slug: data.slug };
}

export async function fetchRecipePage(query: RecipeQuery = {}): Promise<RecipePage> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v));
  });
  const res = await fetch(`/api/recipes?${params.toString()}`);
  if (!res.ok) throw new Error(`API respondeu ${res.status}`);
  const data = (await res.json()) as ApiList;
  const plant = query.diet === 'vegana' || query.diet === 'vegetariana';
  return {
    items: data.items.map((r, i) => toCard(r, i, plant)),
    page: data.page,
    limit: data.limit,
    total: data.total,
  };
}

export async function fetchRecipes(query: RecipeQuery = {}): Promise<RecipeCardData[]> {
  return (await fetchRecipePage(query)).items;
}

/** Receitas parecidas com a da página (mesmo estilo, categoria, ingredientes). */
export async function fetchSimilar(slug: string): Promise<RecipeCardData[]> {
  const res = await fetch(`/api/recipes/${encodeURIComponent(slug)}/similar`);
  if (!res.ok) return [];
  return mapCards(((await res.json()) as { items: ApiRecipe[] }).items);
}

/** Sugestões para a pessoa logada, a partir de favoritos e avaliações. Vazio se ainda não há sinais. */
export async function fetchRecommended(): Promise<RecipeCardData[]> {
  const res = await fetch('/api/recipes/recommended');
  if (!res.ok) return [];
  return mapCards(((await res.json()) as { items: ApiRecipe[] }).items);
}

export type IngredientMatch = { card: RecipeCardData; matched: string[]; missing: number };

/** Receitas que usam os ingredientes digitados (ex.: "frango, arroz e tomate"). */
export async function fetchByIngredients(text: string): Promise<{ terms: string[]; items: IngredientMatch[] }> {
  const res = await fetch(`/api/recipes/by-ingredients?items=${encodeURIComponent(text)}`);
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    terms?: string[];
    items?: (Parameters<typeof mapCards>[0][number] & { matched: string[]; missing: number })[];
  };
  if (!res.ok || !data.items) throw new Error(data.message ?? `API respondeu ${res.status}`);
  const cards = mapCards(data.items);
  return {
    terms: data.terms ?? [],
    items: cards.map((card, i) => ({ card, matched: data.items![i]!.matched, missing: data.items![i]!.missing })),
  };
}

/** Devolve a receita, ou null se não existir (404). */
export async function fetchRecipe(slug: string): Promise<RecipeDetail | null> {
  const res = await fetch(`/api/recipes/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API respondeu ${res.status}`);
  return (await res.json()) as RecipeDetail;
}
