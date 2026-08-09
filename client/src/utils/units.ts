import { formatNumber, parseQuantity } from './scale';

/** original = como está na receita; metric = gramas e ml; cups = xícaras e colheres. */
export type UnitMode = 'original' | 'metric' | 'cups';

export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

// ---------- Densidade média dos ingredientes (gramas em 1 xícara de 240 ml) ----------
// Valores aproximados: a conversão de volume para peso depende de como o ingrediente é medido.
export type Density = { keys: string[]; gPerCup: number; liquid?: boolean };

const DENSITIES: Density[] = [
  { keys: ['acucar de confeiteiro', 'acucar impalpavel'], gPerCup: 120 },
  { keys: ['acucar mascavo', 'acucar demerara'], gPerCup: 180 },
  { keys: ['acucar'], gPerCup: 200 },
  { keys: ['farinha de rosca'], gPerCup: 110 },
  { keys: ['farinha de trigo', 'farinha'], gPerCup: 120 },
  { keys: ['polvilho', 'fecula', 'amido de milho', 'maisena'], gPerCup: 125 },
  { keys: ['chocolate em po', 'cacau em po', 'achocolatado'], gPerCup: 90 },
  { keys: ['chocolate granulado', 'granulado'], gPerCup: 170 },
  { keys: ['manteiga', 'margarina'], gPerCup: 227 },
  { keys: ['oleo'], gPerCup: 220, liquid: true },
  { keys: ['azeite'], gPerCup: 216, liquid: true },
  { keys: ['mel'], gPerCup: 340, liquid: true },
  { keys: ['leite condensado'], gPerCup: 300, liquid: true },
  { keys: ['creme de leite'], gPerCup: 240, liquid: true },
  { keys: ['leite', 'agua', 'caldo', 'suco', 'vinho'], gPerCup: 240, liquid: true },
  { keys: ['arroz'], gPerCup: 185 },
  { keys: ['lentilha', 'grao de bico'], gPerCup: 190 },
  { keys: ['aveia'], gPerCup: 90 },
  { keys: ['queijo ralado', 'parmesao', 'queijo'], gPerCup: 100 },
  { keys: ['sal'], gPerCup: 290 },
  { keys: ['coco ralado'], gPerCup: 80 },
];

/** Palavra inteira (aceita plural): "sal" casa com "Sal e pimenta", mas não com "salsinha". */
export function hasWord(name: string, key: string): boolean {
  return new RegExp(`(^|[^a-z])${key}s?(?![a-z])`).test(name);
}

export function densityFor(name: string): Density | undefined {
  const n = norm(name);
  return DENSITIES.find((d) => d.keys.some((k) => hasWord(n, k)));
}

// ---------- Unidades reconhecidas (português e inglês) ----------
type UnitFamily = 'metric' | 'cups' | 'us';
export type Unit = { kind: 'ml' | 'g'; factor: number; family: UnitFamily };

const UNITS: [RegExp, Unit['kind'], number, UnitFamily][] = [
  [/^(xicaras?|xic\.?|cups?)(\s+de\s+cha)?(?![a-z])/, 'ml', 240, 'cups'],
  [/^(colheres?|colher)\s+de\s+sopa(?![a-z])/, 'ml', 15, 'cups'],
  [/^(tbsp|tablespoons?|tbs)(?![a-z])/, 'ml', 15, 'cups'],
  [/^(colheres?|colher)\s+de\s+cha(?![a-z])/, 'ml', 5, 'cups'],
  [/^(tsp|teaspoons?)(?![a-z])/, 'ml', 5, 'cups'],
  [/^(colheres?|colher)\s+de\s+cafe(?![a-z])/, 'ml', 2.5, 'cups'],
  [/^fl\.?\s*oz(?![a-z])/, 'ml', 29.57, 'us'],
  [/^(ml|mililitros?)(?![a-z])/, 'ml', 1, 'metric'],
  [/^(l|litros?)(?![a-z])/, 'ml', 1000, 'metric'],
  [/^(kg|quilos?|quilogramas?)(?![a-z])/, 'g', 1000, 'metric'],
  [/^(g|gramas?)(?![a-z])/, 'g', 1, 'metric'],
  [/^(oz|ounces?)(?![a-z])/, 'g', 28.35, 'us'],
  [/^(lbs?|pounds?)(?![a-z])/, 'g', 453.6, 'us'],
];

/** Lê a unidade logo depois do número. Devolve null se não for uma unidade conhecida ou se houver texto extra. */
export function parseUnit(rest: string): Unit | null {
  const u = norm(rest);
  for (const [re, kind, factor, family] of UNITS) {
    const m = u.match(re);
    if (!m) continue;
    const tail = u.slice(m[0].length).trim();
    if (tail && !/^\(.*\)$/.test(tail)) return null; // ex.: "colher de sopa cheia": não arriscamos
    return { kind, factor, family };
  }
  return null;
}

// ---------- Formatação ----------
function niceNumber(n: number): number {
  if (n < 10) return Math.round(n * 2) / 2;
  if (n < 100) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}
const dec = (n: number) => String(n).replace('.', ',');

const fmtMass = (g: number) => (g >= 1000 ? `${dec(Math.round(g / 10) / 100)} kg` : `${dec(niceNumber(g))} g`);
const fmtVol = (ml: number) => (ml >= 1000 ? `${dec(Math.round(ml / 10) / 100)} l` : `${dec(niceNumber(ml))} ml`);

function fmtCups(ml: number): string {
  if (ml >= 60) {
    const n = ml / 240;
    return `${formatNumber(n)} ${n > 1.04 ? 'xícaras' : 'xícara'}`;
  }
  if (ml >= 12) {
    const n = ml / 15;
    return `${formatNumber(n)} ${n > 1.04 ? 'colheres' : 'colher'} de sopa`;
  }
  const n = ml / 5;
  return `${formatNumber(n)} ${n > 1.04 ? 'colheres' : 'colher'} de chá`;
}

export type Converted = { text: string; approx: boolean };

/**
 * Converte uma quantidade ("2 xícaras", "500 g", "1 lb") para o modo escolhido.
 * Se não der para converter com segurança (sem número, unidade desconhecida, sem densidade), devolve o texto original.
 * `approx` indica que o valor depende da densidade média do ingrediente.
 */
export function convertMeasure(measure: string, ingredient: string, mode: UnitMode): Converted {
  const same: Converted = { text: measure, approx: false };
  if (mode === 'original') return same;

  const q = parseQuantity(measure);
  if (!q) return same;
  const unit = parseUnit(q.rest);
  if (!unit) return same;

  const amount = q.value * unit.factor; // em ml ou em g
  const density = densityFor(ingredient);

  if (mode === 'metric') {
    if (unit.family === 'metric') return same;
    if (unit.kind === 'g') return { text: fmtMass(amount), approx: false }; // oz, lb
    if (density && !density.liquid) {
      return { text: fmtMass((amount / 240) * density.gPerCup), approx: true };
    }
    return { text: fmtVol(amount), approx: false };
  }

  // mode === 'cups'
  if (unit.family === 'cups') return same;
  if (unit.kind === 'g') {
    if (!density) return same;
    return { text: fmtCups((amount / density.gPerCup) * 240), approx: true };
  }
  return { text: fmtCups(amount), approx: false };
}
