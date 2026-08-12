import { useEffect, useMemo, useState } from 'react';
import { lookupNutrition, type NutritionLookup } from '../services/nutrition';
import { computeNutrition } from '../utils/nutrition';

type Props = {
  ingredients: { name: string; measure: string }[];
  /** porções desejadas / porções originais */
  factor: number;
  servings: number;
  language: string;
};

const num = (n: number, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Informação nutricional estimada, a partir dos valores da USDA FoodData Central. */
export default function RecipeNutrition({ ingredients, factor, servings, language }: Props) {
  const [data, setData] = useState<NutritionLookup | null>(null);
  const [failed, setFailed] = useState(false);
  const [perServing, setPerServing] = useState(true);
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setFailed(false);
    lookupNutrition(
      ingredients.map((i) => i.name),
      language === 'en' ? 'en' : 'pt',
    )
      .then((r) => !cancelled && setData(r))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [ingredients, language]);

  const result = useMemo(() => (data ? computeNutrition(ingredients, factor, data.items) : null), [data, ingredients, factor]);

  const box = 'mt-10 rounded-card border border-line bg-paper p-6';
  const title = <h3 className="text-2xl">Informação nutricional</h3>;

  if (failed) {
    return (
      <div className={box}>
        {title}
        <p className="mt-2 text-cacau">Não consegui carregar a informação nutricional agora.</p>
      </div>
    );
  }
  if (!result) return <div className={box}>Calculando informação nutricional…</div>;

  if (result.covered === 0) {
    return (
      <div className={box}>
        {title}
        <p className="mt-2 text-cacau">
          Não encontrei dados nutricionais para os ingredientes desta receita
          {data?.unavailable ? ' (a base da USDA não respondeu agora; tente de novo mais tarde)' : ''}.
        </p>
      </div>
    );
  }

  const divisor = perServing ? Math.max(servings, 1) : 1;
  const t = result.totals;
  const facts: [string, string][] = [
    ['Proteínas', `${num(t.protein / divisor, 1)} g`],
    ['Carboidratos', `${num(t.carbs / divisor, 1)} g`],
    ['Gorduras', `${num(t.fat / divisor, 1)} g`],
    ['Fibras', `${num(t.fiber / divisor, 1)} g`],
    ['Açúcares', `${num(t.sugars / divisor, 1)} g`],
    ['Sódio', `${num(t.sodium / divisor)} mg`],
  ];
  const total = ingredients.length;

  return (
    <div className={box}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {title}
        <div role="group" aria-label="Valores por" className="flex gap-2">
          {[
            [true, 'Por porção'],
            [false, 'Receita toda'],
          ].map(([value, label]) => (
            <button
              key={String(label)}
              type="button"
              aria-pressed={perServing === value}
              onClick={() => setPerServing(value as boolean)}
              className={`rounded-full border-[1.5px] px-4 py-1.5 text-[15px] font-semibold ${
                perServing === value ? 'border-espresso bg-espresso text-cream' : 'border-[#C9AE8E] text-roast'
              }`}
            >
              {label as string}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4" aria-live="polite">
        <div className="text-[14px] font-semibold text-cacau">Calorias (estimativa)</div>
        <div className="font-display text-4xl font-semibold">{num(t.kcal / divisor)} kcal</div>
        <div className="text-[14px] text-cacau">{perServing ? `em cada uma das ${servings} porções` : `na receita toda, para ${servings} porções`}</div>
      </div>

      <dl className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-sand px-4 py-3">
            <dt className="text-[14px] text-cacau">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-[15px] text-roast">
        Calculado com {result.covered} de {total} ingredientes.
        {result.uncovered.length > 0 && (
          <>
            {' '}
            <button
              type="button"
              aria-expanded={showMissing}
              onClick={() => setShowMissing((s) => !s)}
              className="font-semibold text-tomato underline underline-offset-2"
            >
              {showMissing ? 'Esconder os que ficaram de fora' : 'Ver os que ficaram de fora'}
            </button>
          </>
        )}
      </p>
      {showMissing && (
        <ul className="mt-2 list-disc pl-6 text-[15px] text-cacau">
          {result.uncovered.map((u) => (
            <li key={u.name}>
              {u.name} ({u.reason === 'sem-dados' ? 'sem dados nutricionais' : 'sem quantidade definida, como “a gosto”'})
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-[13px] text-cacau">
        Estimativa com valores médios de ingredientes crus da USDA FoodData Central (U.S. Department of Agriculture, Agricultural
        Research Service), que variam com a marca, o preparo e a quantidade usada. Não é orientação médica nem de nutricionista.
      </p>
    </div>
  );
}
