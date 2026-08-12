import { env } from '../config/env.js';
import { foodQueries } from '../data/foodQueries.js';
import { Food } from '../models/Food.js';

export type Per100g = { kcal: number; protein: number; carbs: number; fat: number; fiber: number; sugars: number; sodium: number };
export type FoodInfo = { description: string; per100g: Per100g };

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasWord = (name: string, key: string) => new RegExp(`(^|[^a-z])${key}s?(?![a-z])`).test(name);

/**
 * Termo de busca na USDA para um ingrediente. Em receitas em português, só ingredientes conhecidos
 * (tabela em data/foodQueries.ts). Em receitas em inglês, usa o próprio nome.
 */
export function resolveQuery(name: string, lang: 'pt' | 'en'): string | null {
  if (lang === 'en') {
    const q = normalize(name);
    return q.length >= 2 ? q : null;
  }
  const n = normalize(name);
  const entry = foodQueries.find((f) => f.keys.some((k) => hasWord(n, k)));
  if (!entry) return null;
  return entry.cooked && /\bcozid/.test(n) ? entry.cooked : entry.query;
}

// Números dos nutrientes na USDA
const N = { energy: '208', protein: '203', fat: '204', carbs: '205', fiber: '291', sugars: '269', sodium: '307' } as const;

type UsdaFood = {
  fdcId: number;
  description: string;
  dataType?: string;
  foodNutrients?: { nutrientNumber?: string; nutrientId?: number; unitName?: string; value?: number }[];
};

function readNutrients(food: UsdaFood): Per100g | null {
  const byNumber = new Map<string, number>();
  for (const n of food.foodNutrients ?? []) {
    if (n.value === undefined) continue;
    if (n.nutrientNumber) byNumber.set(String(n.nutrientNumber), n.value);
  }
  const get = (num: string) => byNumber.get(num) ?? 0;
  const protein = get(N.protein);
  const fat = get(N.fat);
  const carbs = get(N.carbs);
  if (!byNumber.has(N.protein) && !byNumber.has(N.fat) && !byNumber.has(N.carbs)) return null;
  const kcal = byNumber.get(N.energy) ?? protein * 4 + carbs * 4 + fat * 9;
  const round = (x: number) => Math.round(x * 100) / 100;
  return {
    kcal: round(kcal),
    protein: round(protein),
    carbs: round(carbs),
    fat: round(fat),
    fiber: round(get(N.fiber)),
    sugars: round(get(N.sugars)),
    sodium: round(get(N.sodium)),
  };
}

async function searchUsda(query: string): Promise<FoodInfo & { fdcId: number } | null> {
  const params = new URLSearchParams({
    api_key: env.USDA_API_KEY || 'DEMO_KEY',
    query,
    pageSize: '5',
    dataType: 'Foundation,SR Legacy',
  });
  const res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?${params}`);
  if (res.status === 429) throw new Error('Limite de consultas da USDA atingido. Tente mais tarde ou use uma chave própria (USDA_API_KEY).');
  if (!res.ok) throw new Error(`USDA respondeu ${res.status}`);

  const data = (await res.json()) as { foods?: UsdaFood[] };
  for (const food of data.foods ?? []) {
    const per100g = readNutrients(food);
    if (per100g) return { fdcId: food.fdcId, description: food.description, per100g };
  }
  return null;
}

const RETRY_NOT_FOUND_MS = 3 * 24 * 60 * 60 * 1000;

/** Valores por 100 g de um termo de busca: do cache, ou consultando a USDA e guardando o resultado. */
export async function getFoodByQuery(query: string): Promise<FoodInfo | null> {
  const key = query.toLowerCase();
  const cached = await Food.findOne({ query: key }).lean();
  if (cached?.found && cached.per100g) {
    return { description: cached.description ?? '', per100g: cached.per100g as Per100g };
  }
  if (cached && !cached.found && Date.now() - cached.checkedAt.getTime() < RETRY_NOT_FOUND_MS) return null;

  const found = await searchUsda(query); // erros de rede/limite sobem: não guardamos "não achado" por causa deles
  await Food.updateOne(
    { query: key },
    found
      ? { $set: { found: true, description: found.description, fdcId: found.fdcId, per100g: found.per100g, checkedAt: new Date() } }
      : { $set: { found: false, description: '', checkedAt: new Date() }, $unset: { per100g: '', fdcId: '' } },
    { upsert: true },
  );
  return found ? { description: found.description, per100g: found.per100g } : null;
}
