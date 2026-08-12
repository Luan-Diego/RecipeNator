import type { FoodInfo } from '../utils/nutrition';

export type NutritionLookup = { source: string; unavailable: boolean; items: Record<string, FoodInfo | null> };

/** Valores por 100 g de cada ingrediente (a fonte é a USDA FoodData Central; o servidor guarda o que já consultou). */
export async function lookupNutrition(names: string[], lang: 'pt' | 'en'): Promise<NutritionLookup> {
  const res = await fetch('/api/nutrition/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ names: [...new Set(names)], lang }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<NutritionLookup> & { message?: string };
  if (!res.ok || !data.items) throw new Error(data.message ?? `API respondeu ${res.status}`);
  return { source: data.source ?? 'USDA FoodData Central', unavailable: Boolean(data.unavailable), items: data.items };
}
