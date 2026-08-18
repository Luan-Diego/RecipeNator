import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  adminApi,
  reasonLabel,
  type AdminRecipe,
  type AdminReport,
  type AdminStats,
  type ReportStatus,
} from '../services/admin';
import { optimizeImage } from '../utils/image';
import { fieldClass } from './Login';
import NotFound from './NotFound';

const container = 'mx-auto max-w-7xl px-5 sm:px-10';
const pill = (active: boolean) =>
  `rounded-full border-[1.5px] px-4 py-1.5 text-[15px] font-semibold ${active ? 'border-espresso bg-espresso text-cream' : 'border-[#C9AE8E] text-roast'}`;
const small = 'rounded-full border-[1.5px] border-espresso px-3.5 py-1.5 text-[14px] font-semibold disabled:opacity-50';

function ReportsTab({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState<ReportStatus>('open');
  const [items, setItems] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setItems(null);
    adminApi
      .reports(status)
      .then(setItems)
      .catch((e: Error) => setError(e.message));
  }, [status]);
  useEffect(load, [load]);

  async function act(fn: () => Promise<unknown>) {
    setError('');
    try {
      await fn();
      load();
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado.');
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Situação">
        {(
          [
            ['open', 'Abertas'],
            ['resolved', 'Resolvidas'],
            ['dismissed', 'Descartadas'],
          ] as [ReportStatus, string][]
        ).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className={pill(status === key)}>
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-[#FBE3DD] px-4 py-3 text-chili">
          {error}
        </p>
      )}
      {items === null && <p className="mt-6 text-cacau">Carregando…</p>}
      {items?.length === 0 && <p className="mt-6 text-lg text-cacau">Nenhuma denúncia nesta lista.</p>}
      <ul className="mt-6 flex flex-col gap-4">
        {items?.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-paper p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-cacau">
              <span className="font-semibold text-espresso">{r.kind === 'recipe' ? 'Receita' : r.kind === 'cook' ? 'Foto "Fiz!"' : 'Comentário'} · {reasonLabel(r.reason)}</span>
              <span>
                por {r.reporter} em {new Date(r.createdAt).toLocaleDateString('pt-BR')}
              </span>
            </div>
            {r.recipe && (
              <p className="mt-2">
                <Link to={`/recipes/${r.recipe.slug}`} className="font-semibold underline">
                  {r.recipe.title}
                </Link>
                {r.recipe.hidden && <span className="ml-2 rounded-full bg-sand px-2.5 py-0.5 text-xs font-bold">Oculta</span>}
              </p>
            )}
            {r.review && <p className="mt-2 whitespace-pre-line rounded-xl bg-sand px-4 py-3">“{r.review.comment}” ({r.review.rating}/5)</p>}
            {r.cook && (
              <div className="mt-2 flex flex-wrap items-start gap-3 rounded-xl bg-sand p-3">
                {r.cook.photoUrl && <img src={optimizeImage(r.cook.photoUrl, 'card')} alt="" className="h-24 w-32 rounded-lg object-cover" />}
                {r.cook.note && <p className="min-w-0 flex-1 whitespace-pre-line">“{r.cook.note}”</p>}
              </div>
            )}
            {r.kind === 'cook' && !r.cook && <p className="mt-2 text-cacau">Este envio já foi removido.</p>}
            {r.kind === 'review' && !r.review && <p className="mt-2 text-cacau">Este comentário já foi removido.</p>}
            {r.note && <p className="mt-2 text-roast">Detalhes: {r.note}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {r.review && (
                <button type="button" className={small} onClick={() => confirm('Remover este comentário?') && void act(() => adminApi.deleteReview(r.review!.id))}>
                  Remover comentário
                </button>
              )}
              {r.cook && (
                <button type="button" className={small} onClick={() => confirm('Remover este envio?') && void act(() => adminApi.deleteCook(r.cook!.id))}>
                  Remover envio
                </button>
              )}
              {r.kind === 'recipe' && r.recipe && (
                <button
                  type="button"
                  className={small}
                  onClick={() => void act(async () => {
                    await adminApi.patchRecipe(r.recipe!.id, { hidden: !r.recipe!.hidden });
                    if (!r.recipe!.hidden) await adminApi.setReportStatus(r.id, 'resolved');
                  })}
                >
                  {r.recipe.hidden ? 'Mostrar receita' : 'Ocultar receita e resolver'}
                </button>
              )}
              {r.status === 'open' ? (
                <>
                  <button type="button" className={small} onClick={() => void act(() => adminApi.setReportStatus(r.id, 'resolved'))}>
                    Marcar como resolvida
                  </button>
                  <button type="button" className={small} onClick={() => void act(() => adminApi.setReportStatus(r.id, 'dismissed'))}>
                    Descartar
                  </button>
                </>
              ) : (
                <button type="button" className={small} onClick={() => void act(() => adminApi.setReportStatus(r.id, 'open'))}>
                  Reabrir
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PhotoForm({ recipe, onDone }: { recipe: AdminRecipe; onDone: () => void }) {
  const [url, setUrl] = useState('');
  const [credit, setCredit] = useState('');
  const [creditUrl, setCreditUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi.setPhoto(recipe.id, url.trim(), credit, creditUrl);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível trocar a foto.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 grid gap-3 rounded-2xl bg-sand p-4 sm:grid-cols-2">
      <label className="col-span-full flex flex-col gap-1.5 text-[15px] font-semibold">
        Endereço da nova foto (https://…)
        <input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} className={`${fieldClass} font-normal`} />
      </label>
      <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
        Crédito (opcional)
        <input value={credit} maxLength={80} onChange={(e) => setCredit(e.target.value)} className={`${fieldClass} font-normal`} placeholder="Fulano no Pixabay" />
      </label>
      <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
        Página da foto (opcional)
        <input value={creditUrl} maxLength={300} onChange={(e) => setCreditUrl(e.target.value)} className={`${fieldClass} font-normal`} />
      </label>
      <p className="col-span-full text-[13px] text-cacau">Use só fotos que você tenha direito de usar. A imagem é copiada para o seu Cloudinary.</p>
      {error && (
        <p role="alert" className="col-span-full text-sm text-chili">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-dark w-fit disabled:opacity-60">
        {busy ? 'Enviando…' : 'Trocar foto'}
      </button>
    </form>
  );
}

function RecipesTab({ onChange }: { onChange: () => void }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState<AdminRecipe[] | null>(null);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    adminApi
      .recipes(query, filter)
      .then((r) => {
        setItems(r);
        setError('');
      })
      .catch((e: Error) => setError(e.message));
  }, [query, filter]);
  useEffect(load, [load]);

  async function act(fn: () => Promise<unknown>) {
    setError('');
    try {
      await fn();
      load();
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado.');
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar pelo título" aria-label="Buscar pelo título" className={`${fieldClass} max-w-xs`} />
        <button type="submit" className="btn-dark">
          Buscar
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtro">
        {[
          ['all', 'Todas'],
          ['user', 'De usuários'],
          ['hidden', 'Ocultas'],
          ['nophoto', 'Sem foto'],
          ['featured', 'Em destaque'],
        ].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key!)} className={pill(filter === key)}>
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-[#FBE3DD] px-4 py-3 text-chili">
          {error}
        </p>
      )}
      {items === null && <p className="mt-6 text-cacau">Carregando…</p>}
      {items?.length === 0 && <p className="mt-6 text-lg text-cacau">Nenhuma receita encontrada.</p>}
      <ul className="mt-6 flex flex-col gap-4">
        {items?.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-paper p-4">
            <div className="flex flex-wrap items-start gap-4">
              <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-sand">
                {r.imageUrl && <img src={optimizeImage(r.imageUrl, 'card')} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link to={`/recipes/${r.slug}`} className="font-semibold underline">
                  {r.title}
                </Link>
                <p className="text-[14px] text-cacau">
                  {r.source === 'user' ? `Publicada por ${r.author ?? 'conta removida'}` : r.source === 'recipenator' ? 'Receita da casa' : `Importada (${r.source})`}
                  {r.hidden && ' · Oculta'}
                  {r.featured && ' · Em destaque'}
                  {!r.imageUrl && ' · Sem foto'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={small} onClick={() => void act(() => adminApi.patchRecipe(r.id, { hidden: !r.hidden }))}>
                    {r.hidden ? 'Mostrar' : 'Ocultar'}
                  </button>
                  <button type="button" className={small} onClick={() => void act(() => adminApi.patchRecipe(r.id, { featured: !r.featured }))}>
                    {r.featured ? 'Tirar do destaque' : 'Destacar'}
                  </button>
                  <button type="button" className={small} aria-expanded={photoFor === r.id} onClick={() => setPhotoFor(photoFor === r.id ? null : r.id)}>
                    Trocar foto
                  </button>
                  {r.source === 'user' && (
                    <button type="button" className={`${small} border-chili text-chili`} onClick={() => confirm(`Apagar “${r.title}” de vez?`) && void act(() => adminApi.deleteRecipe(r.id))}>
                      Apagar
                    </button>
                  )}
                </div>
              </div>
            </div>
            {photoFor === r.id && (
              <PhotoForm
                recipe={r}
                onDone={() => {
                  setPhotoFor(null);
                  load();
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'reports' | 'recipes'>('reports');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const refresh = useCallback(() => {
    adminApi.stats().then(setStats).catch(() => setStats(null));
  }, []);
  useEffect(refresh, [refresh]);

  if (user?.role !== 'admin') return <NotFound />;

  const cards: [string, number | undefined][] = [
    ['Denúncias abertas', stats?.openReports],
    ['Receitas', stats?.recipes],
    ['De usuários', stats?.userRecipes],
    ['Ocultas', stats?.hidden],
    ['Comentários', stats?.reviews],
    ['Contas', stats?.users],
  ];

  return (
    <section className={`${container} py-12`}>
      <div className="eyebrow">Administração</div>
      <h1 className="mt-2 text-[clamp(32px,4vw,48px)] tracking-[-0.03em]">Painel do RecipeNator</h1>

      <dl className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-sand px-4 py-3">
            <dt className="text-[14px] text-cacau">{label}</dt>
            <dd className="text-2xl font-semibold">{value ?? '–'}</dd>
          </div>
        ))}
      </dl>
      {stats && !stats.photoUpload && (
        <p className="mt-4 rounded-xl bg-sand px-4 py-3 text-[15px] text-roast">Cloudinary desligado: a troca de foto por endereço externo fica indisponível.</p>
      )}

      <div className="mt-10 flex gap-2 border-b border-line pb-4" role="tablist">
        {(
          [
            ['reports', 'Denúncias'],
            ['recipes', 'Receitas'],
          ] as const
        ).map(([key, label]) => (
          <button key={key} role="tab" type="button" aria-selected={tab === key} onClick={() => setTab(key)} className={pill(tab === key)}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6">{tab === 'reports' ? <ReportsTab onChange={refresh} /> : <RecipesTab onChange={refresh} />}</div>
    </section>
  );
}
