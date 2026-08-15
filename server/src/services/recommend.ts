/**
 * Recomendações por semelhança de conteúdo (sem IA): compara categoria, culinária, hashtags, estilo alimentar
 * e ingredientes de uma receita (ou do conjunto de receitas que a pessoa gosta) com as demais.
 */
export type Signature = {
  category: string;
  cuisine?: string | null;
  tags?: string[];
  diets?: string[];
  ingredients?: { name: string }[];
  ratingAvg?: number;
  ratingCount?: number;
};

export type Profile = {
  n: number;
  category: Map<string, number>;
  cuisine: Map<string, number>;
  tags: Map<string, number>;
  diets: Map<string, number>;
  tokens: Map<string, number>;
};

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'sem', 'para', 'picado', 'picada', 'fatiado', 'ralado', 'grande', 'pequeno', 'medio', 'fresco', 'fresca']);
const STAPLES = new Set(['sal', 'agua', 'oleo', 'azeite', 'pimenta', 'acucar', 'salt', 'water', 'oil', 'pepper', 'sugar']);

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Palavras que identificam os ingredientes ("Filé de peixe firme" -> file, peixe, firme), sem itens básicos. */
export function ingredientTokens(list: { name: string }[] = []): Set<string> {
  const out = new Set<string>();
  for (const { name } of list) {
    for (const w of norm(name).split(/[^a-z]+/)) {
      if (w.length < 4 || STOP.has(w) || STAPLES.has(w)) continue;
      out.add(w.endsWith('s') && w.length > 4 ? w.slice(0, -1) : w);
    }
  }
  return out;
}

const bump = (m: Map<string, number>, k: string | null | undefined) => {
  if (k) m.set(k, (m.get(k) ?? 0) + 1);
};

export function buildProfile(recipes: Signature[]): Profile {
  const p: Profile = { n: recipes.length, category: new Map(), cuisine: new Map(), tags: new Map(), diets: new Map(), tokens: new Map() };
  for (const r of recipes) {
    bump(p.category, r.category);
    bump(p.cuisine, r.cuisine);
    (r.tags ?? []).forEach((t) => bump(p.tags, t));
    (r.diets ?? []).forEach((d) => bump(p.diets, d));
    ingredientTokens(r.ingredients).forEach((t) => bump(p.tokens, t));
  }
  return p;
}

/** Nota de semelhança (maior = mais parecida) e um motivo curto para mostrar na tela. */
export function scoreRecipe(r: Signature, p: Profile): { score: number; why: string } {
  if (p.n === 0) return { score: 0, why: '' };
  const share = (m: Map<string, number>, k?: string | null) => (k ? (m.get(k) ?? 0) / p.n : 0);

  const parts: [number, string][] = [];
  parts.push([2 * share(p.category, r.category), 'mesma categoria']);
  if (r.cuisine && r.cuisine !== 'Internacional') parts.push([2 * share(p.cuisine, r.cuisine), `culinária ${r.cuisine}`]);

  const sharedTags = (r.tags ?? []).filter((t) => p.tags.has(t));
  const tagScore = sharedTags.reduce((s, t) => s + share(p.tags, t), 0);
  parts.push([Math.min(tagScore, 2) * 1.5, sharedTags[0] ? `#${sharedTags[0]}` : '']);

  const tokens = ingredientTokens(r.ingredients);
  if (tokens.size > 0) {
    let overlap = 0;
    tokens.forEach((t) => (overlap += share(p.tokens, t)));
    parts.push([Math.min(3, (overlap / Math.sqrt(tokens.size)) * 3), 'ingredientes parecidos']);
  }

  // Quem curte receitas vegetarianas/veganas quer ver mais delas
  for (const d of r.diets ?? []) {
    if (share(p.diets, d) >= 0.6) parts.push([1.5, d === 'vegana' ? 'também vegana' : 'também vegetariana']);
  }

  const rating = r.ratingCount ? (((r.ratingAvg ?? 0) / 5) * Math.min(r.ratingCount, 5)) / 5 : 0;
  const score = parts.reduce((s, [v]) => s + v, 0) + rating;
  const best = parts.filter(([v, why]) => v > 0 && why).sort((a, b) => b[0] - a[0]);
  return { score, why: best.slice(0, 2).map(([, why]) => why).join(' · ') };
}
