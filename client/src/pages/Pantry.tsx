import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import RecipeCard from '../components/RecipeCard';
import { fetchByIngredients, type IngredientMatch } from '../services/api';
import { daysUntil, expiryLabel, pantryApi, type PantryItem } from '../services/pantry';
import { fieldClass } from './Login';

const container = 'mx-auto max-w-7xl px-5 sm:px-10';
const SOON = 7; // "vence logo" = até 7 dias

export default function Pantry() {
  const [items, setItems] = useState<PantryItem[] | null>(null);
  const [max, setMax] = useState(200);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [onlySoon, setOnlySoon] = useState(false);
  const [matches, setMatches] = useState<{ terms: string[]; items: IngredientMatch[] } | null>(null);
  const [matchError, setMatchError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await pantryApi.list();
      setItems(data.items);
      setMax(data.max);
      setLoadError('');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Não consegui carregar a despensa.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  // Itens com validade, do que vence primeiro para o que vence depois
  const withDays = useMemo(() => (items ?? []).map((i) => ({ ...i, days: daysUntil(i.expiresOn) })), [items]);
  const soon = useMemo(() => withDays.filter((i) => i.days !== null && i.days <= SOON), [withDays]);
  const sorted = useMemo(
    () => [...withDays].sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999) || a.name.localeCompare(b.name, 'pt')),
    [withDays],
  );

  // Se não restar nada vencendo, volta para "tudo"
  useEffect(() => {
    if (onlySoon && soon.length === 0) setOnlySoon(false);
  }, [onlySoon, soon.length]);

  // Receitas possíveis (ignora o que já venceu)
  const searchNames = useMemo(
    () => (onlySoon ? soon : withDays).filter((i) => i.days === null || i.days >= 0).map((i) => i.name),
    [onlySoon, soon, withDays],
  );
  const searchKey = searchNames.join('|');
  useEffect(() => {
    let cancelled = false;
    setMatchError('');
    if (searchNames.length === 0) {
      setMatches(null);
      return;
    }
    fetchByIngredients(searchNames.join(', '))
      .then((r) => !cancelled && setMatches(r))
      .catch((e: Error) => !cancelled && setMatchError(e.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await pantryApi.save({ name, quantity, expiresOn });
      setName('');
      setQuantity('');
      setExpiresOn('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(id: string) {
    try {
      await pantryApi.remove(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível remover.');
    }
  }

  return (
    <section className={`${container} py-14`}>
      <div className="eyebrow">Minha despensa</div>
      <h1 className="mt-1.5 text-5xl leading-[1.05] tracking-[-0.03em] sm:text-6xl">O que tenho em casa</h1>
      <p className="mt-3 max-w-2xl text-lg text-roast">
        Cadastre os ingredientes (com validade, se quiser) e veja as receitas que dá para fazer com eles.
      </p>

      <form onSubmit={onAdd} className="mt-8 flex flex-wrap items-end gap-4 rounded-card border border-line bg-paper p-5">
        <label className="flex min-w-[200px] flex-[2_1_220px] flex-col gap-1.5 font-semibold">
          Ingrediente
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={`${fieldClass} font-normal`} placeholder="Ex.: tomate" />
        </label>
        <label className="flex min-w-[140px] flex-[1_1_140px] flex-col gap-1.5 font-semibold">
          Quantidade (opcional)
          <input maxLength={30} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={`${fieldClass} font-normal`} placeholder="Ex.: 500 g" />
        </label>
        <label className="flex min-w-[160px] flex-[1_1_160px] flex-col gap-1.5 font-semibold">
          Validade (opcional)
          <input type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} className={`${fieldClass} font-normal`} />
        </label>
        <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">
          {busy ? 'Salvando…' : 'Adicionar'}
        </button>
        <p className="w-full text-[13px] text-cacau">Adicionar um ingrediente que já está na lista atualiza a quantidade e a validade dele.</p>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-chili">
          {error}
        </p>
      )}

      {loadError && <p className="mt-8 rounded-card bg-sand p-6 text-roast">{loadError}</p>}
      {!loadError && items === null && <p className="mt-8 text-lg text-cacau">Carregando…</p>}

      {items && items.length === 0 && <p className="mt-8 text-lg text-cacau">Sua despensa está vazia. Comece adicionando o que você tem.</p>}

      {sorted.length > 0 && (
        <div className="mt-10">
          <h2 className="text-3xl tracking-[-0.02em]">
            Itens <span className="text-xl text-cacau">({sorted.length}/{max})</span>
          </h2>
          <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
            {sorted.map((i) => {
              const tone = i.days === null ? '' : i.days < 0 ? 'text-chili' : i.days <= SOON ? 'text-paprika' : 'text-cacau';
              return (
                <li key={i.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{i.name}</p>
                    {i.quantity && <p className="text-[14px] text-cacau">{i.quantity}</p>}
                    {i.days !== null && <p className={`text-[14px] font-semibold ${tone}`}>{expiryLabel(i.days)}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover ${i.name}`}
                    onClick={() => void onRemove(i.id)}
                    className="shrink-0 rounded-full border-[1.5px] border-[#C9AE8E] px-3 py-1 text-[14px] font-semibold text-roast"
                  >
                    Remover
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {searchNames.length > 0 && (
        <div className="mt-14 border-t border-line pt-10" aria-live="polite">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl tracking-[-0.02em]">Receitas com o que você tem</h2>
            {soon.length > 0 && (
              <div className="flex gap-2" role="group" aria-label="Quais itens usar">
                {(
                  [
                    [false, 'Tudo da despensa'],
                    [true, `Só o que vence logo (${soon.length})`],
                  ] as [boolean, string][]
                ).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={onlySoon === value}
                    onClick={() => setOnlySoon(value)}
                    className={`rounded-full border-[1.5px] px-4 py-1.5 text-[15px] font-semibold ${
                      onlySoon === value ? 'border-espresso bg-espresso text-cream' : 'border-[#C9AE8E] text-roast'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="mt-2 text-[15px] text-cacau">
            Itens vencidos não entram na busca. Sal, água, óleo e pimenta não contam como faltando.
            {searchNames.length > 25 && ' A busca usa os 25 primeiros itens.'}
          </p>

          {matchError && <p className="mt-6 rounded-card bg-sand p-6 text-roast">{matchError}</p>}
          {!matchError && !matches && <p className="mt-6 text-lg text-cacau">Procurando receitas…</p>}
          {matches && matches.items.length === 0 && (
            <div className="mt-6 flex flex-col items-start gap-4 rounded-card bg-sand p-8">
              <p className="text-lg text-roast">Nenhuma receita usa esses ingredientes por enquanto.</p>
              <Link to="/recipes" className="btn-primary">
                Ver todas as receitas
              </Link>
            </div>
          )}
          {matches && matches.items.length > 0 && (
            <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-7">
              {matches.items.map(({ card, matched, missing }) => (
                <div key={card.id} className="flex flex-col gap-2">
                  <RecipeCard recipe={card} />
                  <p className="px-1 text-[15px] text-cacau">
                    <span className="font-semibold text-espresso">Você tem:</span> {matched.join(', ')}
                    <br />
                    {missing === 0 ? (
                      <span className="font-semibold text-roast">Não falta nenhum ingrediente</span>
                    ) : (
                      <>
                        Faltam {missing} {missing === 1 ? 'ingrediente' : 'ingredientes'}
                      </>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
