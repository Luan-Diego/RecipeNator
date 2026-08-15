import { useEffect, useState } from 'react';
import type { RecipeCardData } from '../types';
import RecipeCard from './RecipeCard';

type Props = {
  title: string;
  subtitle?: string;
  load: () => Promise<RecipeCardData[]>;
  /** Classe do container externo (a Home usa o mesmo espaçamento das outras seções). */
  className?: string;
};

/** Bloco de receitas sugeridas. Se não houver nenhuma, não aparece. */
export default function RecommendedRecipes({ title, subtitle, load, className = 'mt-16 border-t border-line pt-12' }: Props) {
  const [items, setItems] = useState<RecipeCardData[]>([]);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((r) => !cancelled && setItems(r))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (items.length === 0) return null;
  return (
    <section className={className} aria-label={title}>
      <h2 className="text-3xl tracking-[-0.02em]">{title}</h2>
      {subtitle && <p className="mt-1 text-cacau">{subtitle}</p>}
      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-6">
        {items.map((r) => (
          <RecipeCard key={r.id} recipe={r} />
        ))}
      </div>
    </section>
  );
}
