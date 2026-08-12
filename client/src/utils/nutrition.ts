import { parseQuantity, scaleMeasure } from './scale';
import { densityFor, hasWord, norm, parseUnit } from './units';

/** Valores por 100 g (sódio em mg). */
export type Per100g = { kcal: number; protein: number; carbs: number; fat: number; fiber: number; sugars: number; sodium: number };
export type FoodInfo = { description: string; per100g: Per100g };

export const EMPTY: Per100g = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugars: 0, sodium: 0 };

// Peso médio de ingredientes que as receitas contam em unidades (g por unidade).
// `tail`: o que vem depois do número ("dentes", "lata"). Sem `tail`, vale para a unidade inteira ("4 ovos").
type Piece = { keys: string[]; g: number; tail?: RegExp };

const PIECES: Piece[] = [
  { keys: ['ovo'], g: 50 },
  { keys: ['cenoura'], g: 80 },
  { keys: ['cebola'], g: 110 },
  { keys: ['tomate cereja'], g: 15 },
  { keys: ['tomate'], g: 120 },
  { keys: ['pimentao'], g: 150 },
  { keys: ['batata'], g: 150 },
  { keys: ['abobrinha'], g: 200 },
  { keys: ['banana'], g: 120 },
  { keys: ['maca'], g: 180 },
  { keys: ['abacate'], g: 200 },
  { keys: ['limao'], g: 30 }, // o suco de um limão
  { keys: ['tortilha'], g: 25 },
  { keys: ['alho'], g: 4, tail: /^dentes?\b/ },
  { keys: ['leite condensado', 'leite'], g: 395, tail: /^latas?\b/ },
  { keys: ['creme de leite'], g: 200, tail: /^(latas?|caixinhas?)\b/ },
  { keys: ['coentro', 'salsinha', 'salsa'], g: 50, tail: /^macos?\b/ },
  { keys: ['*'], g: 10, tail: /^punhados?\b/ },
  { keys: ['*'], g: 0.4, tail: /^pitadas?\b/ },
];

/** Quantidade em gramas de um ingrediente ("2 xícaras", "500 g", "4", "3 dentes"), ou null se não der para saber. */
export function gramsFor(measure: string, ingredient: string): number | null {
  const q = parseQuantity(measure);
  if (!q) return null;

  const unit = parseUnit(q.rest);
  if (unit) {
    const amount = q.value * unit.factor;
    if (unit.kind === 'g') return amount;
    const density = densityFor(ingredient);
    return density ? (amount / 240) * density.gPerCup : amount; // sem densidade conhecida: ~1 g por ml
  }

  const n = norm(ingredient);
  const tail = norm(q.rest);
  for (const p of PIECES) {
    if (p.keys[0] !== '*' && !p.keys.some((k) => hasWord(n, k))) continue;
    const matches = p.tail ? p.tail.test(tail) : tail === '' || /^(unidades?|un)\b/.test(tail);
    if (matches) return q.value * p.g;
  }
  return null;
}

export type NutritionResult = {
  totals: Per100g;
  /** quantos ingredientes entraram na conta */
  covered: number;
  uncovered: { name: string; reason: 'sem-dados' | 'sem-quantidade' }[];
};

const isWater = (name: string) => /(^|[^a-z])agua(?![a-z])/.test(norm(name)) && !/coco/.test(norm(name));

/**
 * Soma os nutrientes da receita. `factor` = porções desejadas / porções originais.
 * `lookup` traz os valores por 100 g de cada ingrediente (null = sem dados).
 */
export function computeNutrition(
  ingredients: { name: string; measure: string }[],
  factor: number,
  lookup: Record<string, FoodInfo | null>,
): NutritionResult {
  const totals = { ...EMPTY };
  let covered = 0;
  const uncovered: NutritionResult['uncovered'] = [];

  for (const ing of ingredients) {
    if (isWater(ing.name)) {
      covered++; // água não tem calorias nem nutrientes relevantes
      continue;
    }
    const info = lookup[ing.name];
    if (!info) {
      uncovered.push({ name: ing.name, reason: 'sem-dados' });
      continue;
    }
    const grams = gramsFor(scaleMeasure(ing.measure, factor), ing.name);
    if (grams === null) {
      uncovered.push({ name: ing.name, reason: 'sem-quantidade' });
      continue;
    }
    const k = grams / 100;
    for (const key of Object.keys(totals) as (keyof Per100g)[]) totals[key] += info.per100g[key] * k;
    covered++;
  }
  return { totals, covered, uncovered };
}
