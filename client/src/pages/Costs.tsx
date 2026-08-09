import { useEffect, useMemo, useState } from 'react';
import PriceForm from '../components/PriceForm';
import { pricesApi } from '../services/prices';
import { baseUnitLabel, brl, type PriceEntry } from '../utils/cost';

/** /costs: o catálogo pessoal de preços usado na calculadora de custos. */
export default function Costs() {
  const [items, setItems] = useState<PriceEntry[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    pricesApi
      .list()
      .then((r) => !cancelled && setItems(r))
      .catch(() => !cancelled && setError('Não consegui carregar seus preços.'));
    return () => {
      cancelled = true;
    };
  }, []);

  const stores = useMemo(() => [...new Set((items ?? []).map((p) => p.store))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [items]);

  // Agrupa por ingrediente; dentro de cada grupo, do mais barato para o mais caro
  const groups = useMemo(() => {
    const map = new Map<string, PriceEntry[]>();
    for (const p of items ?? []) map.set(p.key, [...(map.get(p.key) ?? []), p]);
    return [...map.values()]
      .map((g) => g.sort((a, b) => a.basePrice - b.basePrice))
      .sort((a, b) => a[0]!.name.localeCompare(b[0]!.name, 'pt-BR'));
  }, [items]);

  async function remove(id: string) {
    setError('');
    try {
      await pricesApi.remove(id);
      setItems((prev) => (prev ?? []).filter((p) => p.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-5 py-14 sm:px-10">
      <div className="eyebrow">Planejamento</div>
      <h1 className="mt-1.5 text-5xl leading-[1.05] tracking-[-0.03em] sm:text-6xl">Meus preços</h1>
      <p className="mt-3 max-w-2xl text-lg text-cacau">
        Cadastre quanto você paga pelos ingredientes, em cada loja. Com isso, cada receita mostra o custo total, o custo por
        porção e qual loja sai mais barata.
      </p>

      <div className="mt-8 rounded-card border border-line bg-paper p-6">
        <h2 className="mb-4 text-2xl">Novo preço</h2>
        <PriceForm stores={stores} onSaved={(entry) => setItems((prev) => [...(prev ?? []).filter((p) => p.id !== entry.id), entry])} />
        <p className="mt-3 text-[14px] text-cacau">
          Dica: use o nome simples, como “farinha de trigo”, “ovo” ou “leite condensado”. Salvar de novo o mesmo ingrediente na mesma
          loja atualiza o preço. Para ingredientes que a receita usa em unidades (ovos, cenouras, latas), cadastre o preço por unidade.
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-chili">
          {error}
        </p>
      )}

      <div className="mt-10" aria-live="polite">
        {items === null && !error && <p className="text-lg text-cacau">Carregando…</p>}
        {items !== null && items.length === 0 && (
          <div className="rounded-card bg-sand p-8 text-lg text-roast">
            Nenhum preço cadastrado ainda. Preencha o formulário acima, ou abra uma receita e use “Informar preço” nos detalhes do custo.
          </div>
        )}
        {groups.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-6">
            {groups.map((g) => (
              <div key={g[0]!.key} className="rounded-card border border-line bg-paper p-5">
                <h3 className="text-xl">{g[0]!.name}</h3>
                <ul className="mt-3 divide-y divide-line">
                  {g.map((p, i) => (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div>
                        <div className="font-semibold">
                          {p.store}
                          {g.length > 1 && i === 0 && (
                            <span className="ml-2 rounded-full bg-saffron px-2.5 py-0.5 text-[12px] font-semibold">Mais barato</span>
                          )}
                        </div>
                        <div className="text-[14px] text-cacau">
                          {brl(p.price)} por {p.quantity.toLocaleString('pt-BR')} {p.unit === 'un' ? 'unid.' : p.unit}
                          {' · '}
                          {brl(p.basePrice)} por {baseUnitLabel[p.baseUnit]}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void remove(p.id)}
                        aria-label={`Remover o preço de ${p.name} em ${p.store}`}
                        className="shrink-0 px-2 py-1 text-[14px] font-semibold text-cacau underline hover:text-chili"
                      >
                        Remover
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
