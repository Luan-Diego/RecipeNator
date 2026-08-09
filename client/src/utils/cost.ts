import { parseQuantity, scaleMeasure } from './scale';
import { densityFor, hasWord, norm, parseUnit } from './units';

export type PriceEntry = {
  id: string;
  name: string;
  key: string;
  store: string;
  price: number;
  quantity: number;
  unit: 'g' | 'kg' | 'ml' | 'l' | 'un';
  /** preço por kg, litro ou unidade */
  baseUnit: 'kg' | 'l' | 'un';
  basePrice: number;
};

export type CostLine = {
  name: string;
  measure: string;
  cost: number | null;
  /** loja do preço usado */
  store?: string;
  /** por que não há custo: sem preço cadastrado, sem quantidade ("a gosto") ou unidade que não dá para comparar */
  reason?: 'sem-preco' | 'sem-quantidade' | 'incompativel';
};

export type RecipeCostResult = {
  lines: CostLine[];
  total: number;
  /** ingredientes que ainda precisam de preço (ou de um preço em unidade compatível) */
  missing: number;
};

type Amount = { kind: 'g' | 'ml' | 'count'; value: number };

function readAmount(measure: string): Amount | null {
  const q = parseQuantity(measure);
  if (!q) return null;
  const unit = parseUnit(q.rest);
  if (unit) return { kind: unit.kind, value: q.value * unit.factor };
  return { kind: 'count', value: q.value }; // "2", "3 dentes", "1 lata"
}

/** Custo de uma quantidade com um preço cadastrado, ou null se as unidades não combinam. */
function costWith(entry: PriceEntry, amount: Amount, ingredient: string): number | null {
  if (amount.kind === 'count') return entry.baseUnit === 'un' ? amount.value * entry.basePrice : null;
  if (entry.baseUnit === 'un') return null;

  const density = densityFor(ingredient);
  if (amount.kind === 'g') {
    if (entry.baseUnit === 'kg') return (amount.value / 1000) * entry.basePrice;
    if (!density) return null;
    return (((amount.value / density.gPerCup) * 240) / 1000) * entry.basePrice; // g -> ml -> litros
  }
  // ml
  if (entry.baseUnit === 'l') return (amount.value / 1000) * entry.basePrice;
  if (!density) return null;
  return (((amount.value / 240) * density.gPerCup) / 1000) * entry.basePrice; // ml -> g -> kg
}

/**
 * Custo da receita para as porções escolhidas (`factor` = porções desejadas / porções originais).
 * `store` vazio usa, em cada ingrediente, o preço mais barato entre as lojas cadastradas.
 */
export function costRecipe(
  ingredients: { name: string; measure: string }[],
  factor: number,
  prices: PriceEntry[],
  store = '',
): RecipeCostResult {
  const lines: CostLine[] = ingredients.map((ing) => {
    const measure = scaleMeasure(ing.measure, factor);
    const base = { name: ing.name, measure };

    const amount = readAmount(measure);
    if (!amount) return { ...base, cost: null, reason: 'sem-quantidade' };

    const n = norm(ing.name);
    const matches = prices.filter((p) => hasWord(n, p.key) && (!store || p.store === store));
    if (matches.length === 0) return { ...base, cost: null, reason: 'sem-preco' };

    // Prefere o nome mais específico ("leite condensado" antes de "leite")
    const longest = Math.max(...matches.map((p) => p.key.length));
    const best = matches
      .filter((p) => p.key.length === longest)
      .map((p) => ({ p, cost: costWith(p, amount, ing.name) }))
      .filter((x): x is { p: PriceEntry; cost: number } => x.cost !== null)
      .sort((a, b) => a.cost - b.cost)[0];
    if (!best) return { ...base, cost: null, reason: 'incompativel' };

    return { ...base, cost: best.cost, store: best.p.store };
  });

  return {
    lines,
    total: lines.reduce((sum, l) => sum + (l.cost ?? 0), 0),
    missing: lines.filter((l) => l.reason === 'sem-preco' || l.reason === 'incompativel').length,
  };
}

export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const baseUnitLabel: Record<PriceEntry['baseUnit'], string> = { kg: 'kg', l: 'litro', un: 'unidade' };
