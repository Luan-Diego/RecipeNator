import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { pricesApi } from '../services/prices';
import { brl, costRecipe, type PriceEntry } from '../utils/cost';
import PriceForm from './PriceForm';
import { fieldClass } from '../pages/Login';

type Props = {
  ingredients: { name: string; measure: string }[];
  /** porções desejadas / porções originais */
  factor: number;
  servings: number;
};

const reasonText = {
  'sem-preco': 'sem preço',
  'sem-quantidade': 'sem quantidade',
  incompativel: 'unidade diferente do preço',
} as const;

/** Custo estimado da receita com os preços que a pessoa cadastrou: total, por porção, por loja e margem de lucro. */
export default function RecipeCost({ ingredients, factor, servings }: Props) {
  const { user } = useAuth();
  const [prices, setPrices] = useState<PriceEntry[] | null>(null);
  const [error, setError] = useState('');
  const [store, setStore] = useState('');
  const [margin, setMargin] = useState('100');
  const [details, setDetails] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    pricesApi
      .list()
      .then((r) => !cancelled && setPrices(r))
      .catch(() => !cancelled && setError('Não consegui carregar seus preços.'));
    return () => {
      cancelled = true;
    };
  }, [user]);

  const stores = useMemo(() => [...new Set((prices ?? []).map((p) => p.store))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [prices]);
  const result = useMemo(() => costRecipe(ingredients, factor, prices ?? [], store), [ingredients, factor, prices, store]);
  const byStore = useMemo(
    () => (stores.length > 1 ? stores.map((s) => ({ store: s, ...costRecipe(ingredients, factor, prices ?? [], s) })) : []),
    [stores, ingredients, factor, prices],
  );

  const box = 'mt-10 rounded-card border border-line bg-paper p-6 print:hidden';

  if (!user) {
    return (
      <div className={box}>
        <h3 className="text-2xl">Custo estimado</h3>
        <p className="mt-2 text-cacau">
          <Link to="/login" className="font-semibold text-tomato underline">
            Entre na sua conta
          </Link>{' '}
          para calcular quanto esta receita custa com os preços que você paga.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={box}>
        <h3 className="text-2xl">Custo estimado</h3>
        <p role="alert" className="mt-2 text-chili">
          {error}
        </p>
      </div>
    );
  }
  if (!prices) return <div className={box}>Calculando custo…</div>;

  const perServing = servings > 0 ? result.total / servings : 0;
  const m = Number(margin.replace(',', '.'));
  const marginOk = Number.isFinite(m) && m >= 0;
  const suggested = perServing * (1 + (marginOk ? m : 0) / 100);
  const pricedCount = result.lines.filter((l) => l.cost !== null).length;

  return (
    <div className={box}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-2xl">Custo estimado</h3>
        <Link to="/costs" className="text-[15px] font-semibold text-tomato underline">
          Meus preços
        </Link>
      </div>

      {prices.length === 0 ? (
        <p className="mt-3 text-cacau">
          Você ainda não cadastrou preços. Abra os detalhes abaixo para informar o preço dos ingredientes desta receita, ou
          vá em <Link to="/costs" className="font-semibold text-tomato underline">Meus preços</Link>.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-x-10 gap-y-3" aria-live="polite">
            <div>
              <div className="text-[14px] font-semibold text-cacau">Total ({servings} porções)</div>
              <div className="font-display text-4xl font-semibold">{brl(result.total)}</div>
            </div>
            <div>
              <div className="text-[14px] font-semibold text-cacau">Por porção</div>
              <div className="font-display text-4xl font-semibold">{brl(perServing)}</div>
            </div>
          </div>
          {result.missing > 0 && (
            <p className="mt-2 text-[15px] text-roast">
              Valor parcial: faltam preços compatíveis para {result.missing}{' '}
              {result.missing === 1 ? 'ingrediente' : 'ingredientes'} ({pricedCount} de {result.lines.length} entraram na conta).
            </p>
          )}
        </>
      )}

      {stores.length > 1 && (
        <div className="mt-5">
          <label htmlFor="loja-custo" className="mb-1 block text-[14px] font-semibold">
            Preços de
          </label>
          <select id="loja-custo" value={store} onChange={(e) => setStore(e.target.value)} className={`${fieldClass} w-auto min-w-[220px]`}>
            <option value="">O mais barato de cada ingrediente</option>
            {stores.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <table className="mt-4 w-full max-w-lg text-left text-[15px]">
            <caption className="sr-only">Comparação do custo da receita por loja</caption>
            <thead>
              <tr className="border-b border-line text-cacau">
                <th scope="col" className="py-2 pr-4 font-semibold">Loja</th>
                <th scope="col" className="py-2 pr-4 font-semibold">Total</th>
                <th scope="col" className="py-2 font-semibold">Sem preço</th>
              </tr>
            </thead>
            <tbody>
              {byStore.map((b) => (
                <tr key={b.store} className="border-b border-line">
                  <th scope="row" className="py-2 pr-4 font-medium">{b.store}</th>
                  <td className="py-2 pr-4">{brl(b.total)}</td>
                  <td className="py-2">{b.missing}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[13px] text-cacau">Compare só lojas com poucos ingredientes sem preço: o total delas não inclui o que falta.</p>
        </div>
      )}

      {pricedCount > 0 && (
        <div className="mt-6 rounded-2xl bg-sand p-5">
          <div className="font-semibold">Vai vender este prato?</div>
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="margem" className="mb-1 block text-[14px] font-semibold">
                Margem sobre o custo (%)
              </label>
              <input id="margem" value={margin} onChange={(e) => setMargin(e.target.value)} inputMode="decimal" className={`${fieldClass} w-32`} />
            </div>
            <p className="text-lg">
              Preço sugerido por porção: <strong>{brl(suggested)}</strong>
              <span className="block text-[14px] text-cacau">Lucro de {brl(suggested - perServing)} por porção, sem contar gás, embalagem e mão de obra.</span>
            </p>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-expanded={details}
        onClick={() => setDetails((d) => !d)}
        className="mt-6 text-[15px] font-semibold text-tomato underline underline-offset-2"
      >
        {details ? 'Esconder detalhes por ingrediente' : 'Ver detalhes por ingrediente'}
      </button>

      {details && (
        <ul className="mt-3 divide-y divide-line">
          {result.lines.map((l, i) => (
            <li key={`${l.name}-${i}`} className="py-3">
              <div className="flex items-baseline justify-between gap-4">
                <span>
                  {l.name} <span className="text-cacau">({l.measure})</span>
                </span>
                {l.cost !== null ? (
                  <span className="shrink-0 font-semibold text-caramel">
                    {brl(l.cost)} <span className="text-[13px] font-normal text-cacau">{l.store}</span>
                  </span>
                ) : (
                  <span className="shrink-0 text-[14px] text-cacau">{l.reason ? reasonText[l.reason] : ''}</span>
                )}
              </div>

              {(l.reason === 'sem-preco' || l.reason === 'incompativel') &&
                (adding === l.name ? (
                  <div className="mt-3 rounded-2xl bg-sand p-4">
                    {l.reason === 'incompativel' && (
                      <p className="mb-3 text-[14px] text-roast">
                        A receita usa este ingrediente em unidades (ou em medida que não combina com o preço). Cadastre também o preço
                        por unidade, ou por kg/litro, conforme a receita pede.
                      </p>
                    )}
                    <PriceForm
                      initialName={l.name}
                      stores={stores}
                      initialUnit={l.reason === 'incompativel' ? 'un' : 'kg'}
                      onSaved={(entry) => {
                        setPrices((prev) => [...(prev ?? []).filter((p) => p.id !== entry.id), entry]);
                        setAdding(null);
                      }}
                      onCancel={() => setAdding(null)}
                    />
                  </div>
                ) : (
                  <button type="button" onClick={() => setAdding(l.name)} className="mt-1 text-[14px] font-semibold text-tomato underline underline-offset-2">
                    Informar preço
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[13px] text-cacau">
        Estimativa com base nos preços que você cadastrou. Medidas em xícaras e colheres são convertidas em peso por densidades
        médias, então o valor pode variar um pouco.
      </p>
    </div>
  );
}
