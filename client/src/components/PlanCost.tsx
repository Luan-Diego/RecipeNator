import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fieldClass } from '../pages/Login';
import { fetchRecipe } from '../services/api';
import type { PlanEntry } from '../services/mealPlan';
import { pricesApi } from '../services/prices';
import { brl, costRecipe, type PriceEntry } from '../utils/cost';
import { BASE_SERVINGS } from '../utils/scale';

const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

/** Custo do cardápio da semana, com os preços cadastrados em "Meus preços". */
export default function PlanCost({ entries }: { entries: PlanEntry[] }) {
  const [prices, setPrices] = useState<PriceEntry[] | null>(null);
  const [error, setError] = useState('');
  const [store, setStore] = useState('');
  const [details, setDetails] = useState(false);
  // Receitas recém-adicionadas ao planejador ainda não trazem os ingredientes: buscamos aqui
  const [extra, setExtra] = useState<Record<string, { name: string; measure: string }[]>>({});

  useEffect(() => {
    const requested = new Set<string>();
    for (const e of entries) {
      const id = e.recipe._id;
      if (e.recipe.ingredients || !e.recipe.slug || id in extra || requested.has(id)) continue;
      requested.add(id);
      fetchRecipe(e.recipe.slug)
        .then((r) => r && setExtra((prev) => ({ ...prev, [id]: r.ingredients })))
        .catch(() => undefined);
    }
  }, [entries, extra]);

  useEffect(() => {
    let cancelled = false;
    pricesApi
      .list()
      .then((r) => !cancelled && setPrices(r))
      .catch(() => !cancelled && setError('Não consegui carregar seus preços.'));
    return () => {
      cancelled = true;
    };
  }, []);

  const stores = useMemo(() => [...new Set((prices ?? []).map((p) => p.store))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [prices]);

  const ingredientsOf = (e: PlanEntry) => e.recipe.ingredients ?? extra[e.recipe._id];

  const computeAll = (s: string) =>
    entries.map((e) => ({ e, r: costRecipe(ingredientsOf(e) ?? [], e.servings / BASE_SERVINGS, prices ?? [], s) }));

  const computed = useMemo(() => computeAll(store), [entries, extra, prices, store]); // eslint-disable-line react-hooks/exhaustive-deps
  const byStore = useMemo(
    () => (stores.length > 1 ? stores.map((s) => ({ store: s, total: computeAll(s).reduce((sum, c) => sum + c.r.total, 0) })) : []),
    [stores, entries, extra, prices], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const pending = entries.filter((e) => !ingredientsOf(e)).length;

  if (entries.length === 0) return null;
  const box = 'mt-10 rounded-card border border-line bg-paper p-6 print:hidden';

  if (error) {
    return (
      <div className={box}>
        <h2 className="text-2xl">Custo do cardápio</h2>
        <p role="alert" className="mt-2 text-chili">
          {error}
        </p>
      </div>
    );
  }
  if (!prices) return <div className={box}>Calculando custo…</div>;

  if (prices.length === 0) {
    return (
      <div className={box}>
        <h2 className="text-2xl">Custo do cardápio</h2>
        <p className="mt-2 text-cacau">
          Cadastre os preços dos ingredientes em{' '}
          <Link to="/costs" className="font-semibold text-tomato underline">
            Meus preços
          </Link>{' '}
          para ver quanto este cardápio custa.
        </p>
      </div>
    );
  }

  const total = computed.reduce((sum, c) => sum + c.r.total, 0);
  const portions = entries.reduce((sum, e) => sum + e.servings, 0);
  const perDay = DAYS.map((name, d) => ({
    name,
    count: computed.filter((c) => c.e.day === d).length,
    total: computed.filter((c) => c.e.day === d).reduce((sum, c) => sum + c.r.total, 0),
  })).filter((d) => d.count > 0);

  // Ingredientes que ainda precisam de preço, sem repetir
  const missingNames = [
    ...new Set(
      computed.flatMap((c) => c.r.lines.filter((l) => l.reason === 'sem-preco' || l.reason === 'incompativel').map((l) => l.name)),
    ),
  ].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <div className={box}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-2xl">Custo do cardápio</h2>
        <Link to="/costs" className="text-[15px] font-semibold text-tomato underline">
          Meus preços
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-x-10 gap-y-3" aria-live="polite">
        <div>
          <div className="text-[14px] font-semibold text-cacau">Total da semana</div>
          <div className="font-display text-4xl font-semibold">{brl(total)}</div>
        </div>
        <div>
          <div className="text-[14px] font-semibold text-cacau">Média por porção</div>
          <div className="font-display text-4xl font-semibold">{brl(portions > 0 ? total / portions : 0)}</div>
        </div>
      </div>

      {pending > 0 && (
        <p role="status" className="mt-3 text-[15px] text-roast">
          Carregando os ingredientes de {pending} {pending === 1 ? 'receita' : 'receitas'}… o total ainda está incompleto.
        </p>
      )}

      {missingNames.length > 0 && (
        <p className="mt-3 text-[15px] text-roast">
          Valor parcial. Faltam preços compatíveis para: {missingNames.slice(0, 8).join(', ')}
          {missingNames.length > 8 ? ` e mais ${missingNames.length - 8}` : ''}. Abra cada receita e use “Informar preço”, ou cadastre
          em <Link to="/costs" className="font-semibold text-tomato underline">Meus preços</Link>.
        </p>
      )}

      {stores.length > 1 && (
        <div className="mt-5">
          <label htmlFor="loja-cardapio" className="mb-1 block text-[14px] font-semibold">
            Preços de
          </label>
          <select id="loja-cardapio" value={store} onChange={(e) => setStore(e.target.value)} className={`${fieldClass} w-auto min-w-[220px]`}>
            <option value="">O mais barato de cada ingrediente</option>
            {stores.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ul className="mt-3 flex flex-wrap gap-2">
            {byStore.map((b) => (
              <li key={b.store} className="rounded-full bg-sand px-4 py-1.5 text-[15px]">
                {b.store}: <strong>{brl(b.total)}</strong>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[13px] text-cacau">O total de cada loja não inclui os ingredientes que ela não tem cadastrados.</p>
        </div>
      )}

      <button
        type="button"
        aria-expanded={details}
        onClick={() => setDetails((d) => !d)}
        className="mt-5 text-[15px] font-semibold text-tomato underline underline-offset-2"
      >
        {details ? 'Esconder detalhes' : 'Ver custo por dia e por receita'}
      </button>

      {details && (
        <div className="mt-3 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-lg">Por dia</h3>
            <ul className="mt-2 divide-y divide-line">
              {perDay.map((d) => (
                <li key={d.name} className="flex justify-between gap-4 py-2">
                  <span>{d.name}</span>
                  <span className="font-semibold text-caramel">{brl(d.total)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-lg">Por receita</h3>
            <ul className="mt-2 divide-y divide-line">
              {computed.map(({ e, r }, i) => (
                <li key={`${e.recipe._id}-${i}`} className="flex justify-between gap-4 py-2">
                  <span>
                    {e.recipe.title} <span className="text-cacau">({e.servings} porç.)</span>
                  </span>
                  <span className="shrink-0 font-semibold text-caramel">{brl(r.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <p className="mt-4 text-[13px] text-cacau">Estimativa com base nos preços que você cadastrou, somando cada receita separadamente.</p>
    </div>
  );
}
