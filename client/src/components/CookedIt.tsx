import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fieldClass } from '../pages/Login';
import { cooksApi, type Cook } from '../services/cooks';
import { MAX_PHOTO_BYTES, PHOTO_TYPES, uploadPhoto, uploadsEnabled } from '../services/uploads';
import { optimizeImage } from '../utils/image';
import ReportButton from './ReportButton';

/** "Fiz essa receita!": a pessoa mostra como ficou o prato (foto opcional) e vê o que outras pessoas fizeram. */
export default function CookedIt({ slug }: { slug: string }) {
  const { user } = useAuth();
  const location = useLocation();
  const [items, setItems] = useState<Cook[] | null>(null);
  const [count, setCount] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [photoEnabled, setPhotoEnabled] = useState(false);

  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [keepPhoto, setKeepPhoto] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await cooksApi.list(slug);
      setItems(data.items);
      setCount(data.count);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [slug]);

  useEffect(() => {
    setItems(null);
    setOpen(false);
    void load();
  }, [load, user?.id]);

  useEffect(() => {
    void uploadsEnabled().then(setPhotoEnabled);
  }, []);

  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const mine = items?.find((c) => c.mine);

  function openForm() {
    setNote(mine?.note ?? '');
    setKeepPhoto(mine?.photoUrl ?? '');
    setPhoto(null);
    setError('');
    setOpen(true);
  }

  function onPick(file: File | undefined) {
    if (file && !PHOTO_TYPES.includes(file.type)) return setError('Use uma foto JPG, PNG ou WebP.');
    if (file && file.size > MAX_PHOTO_BYTES) return setError('A foto pode ter no máximo 5 MB.');
    setError('');
    setPhoto(file ?? null);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const photoUrl = photo ? await uploadPhoto(photo) : keepPhoto;
      await cooksApi.save(slug, photoUrl, note);
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  }

  async function onUndo() {
    if (!confirm('Desfazer o seu "Fiz essa receita"?')) return;
    try {
      await cooksApi.remove(slug);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível desfazer.');
    }
  }

  const withPhoto = items?.filter((c) => c.photoUrl) ?? [];
  const shownPhoto = preview || keepPhoto;

  return (
    <section className="mt-16 border-t border-line pt-12" aria-labelledby="fiz-titulo">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="fiz-titulo" className="text-3xl tracking-[-0.02em]">
            Fiz essa receita!
          </h2>
          <p className="mt-1 text-cacau">
            {count === 0 ? 'Ninguém marcou ainda. Seja a primeira pessoa.' : count === 1 ? '1 pessoa já fez.' : `${count} pessoas já fizeram.`}
          </p>
        </div>
        {user ? (
          !open && (
            <div className="flex flex-wrap gap-3 print:hidden">
              <button type="button" onClick={openForm} className="btn-primary">
                {mine ? 'Editar o meu' : 'Eu fiz!'}
              </button>
              {mine && (
                <button type="button" onClick={onUndo} className="rounded-full border-[1.5px] border-espresso px-5 py-2.5 font-semibold">
                  Desfazer
                </button>
              )}
            </div>
          )
        ) : (
          <p className="text-cacau">
            <Link to="/login" state={{ from: location.pathname }} className="font-semibold underline">
              Entre
            </Link>{' '}
            para marcar que fez.
          </p>
        )}
      </div>

      {open && (
        <form onSubmit={onSubmit} className="mt-6 flex max-w-xl flex-col gap-4 rounded-card border border-line bg-paper p-5">
          {photoEnabled && (
            <div className="flex flex-col gap-2">
              <span className="font-semibold">Foto de como ficou (opcional)</span>
              {shownPhoto && <img src={shownPhoto} alt="Prévia da foto" className="max-h-60 w-full rounded-2xl object-cover" />}
              <div className="flex flex-wrap gap-3">
                <label className="w-fit cursor-pointer rounded-full border-[1.5px] border-espresso px-4 py-2 text-[15px] font-semibold">
                  {shownPhoto ? 'Trocar foto' : 'Escolher foto'}
                  <input type="file" accept={PHOTO_TYPES.join(',')} className="sr-only" onChange={(e) => onPick(e.target.files?.[0])} />
                </label>
                {shownPhoto && (
                  <button
                    type="button"
                    className="rounded-full border-[1.5px] border-[#C9AE8E] px-4 py-2 text-[15px] font-semibold text-roast"
                    onClick={() => {
                      setPhoto(null);
                      setKeepPhoto('');
                    }}
                  >
                    Tirar foto
                  </button>
                )}
              </div>
            </div>
          )}
          <label className="flex flex-col gap-1.5 font-semibold">
            Como foi? (opcional)
            <textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={`${fieldClass} font-normal`} placeholder="Mudou algum ingrediente? Deu certo?" />
          </label>
          {error && (
            <p role="alert" className="text-sm text-chili">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="btn-dark disabled:opacity-60">
              {busy ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full border-[1.5px] border-[#C9AE8E] px-5 py-2.5 font-semibold text-roast">
              Cancelar
            </button>
          </div>
        </form>
      )}
      {!open && error && (
        <p role="alert" className="mt-3 text-sm text-chili">
          {error}
        </p>
      )}

      {loadError && <p className="mt-6 text-cacau">Não consegui carregar os envios agora.</p>}

      {withPhoto.length > 0 && (
        <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5">
          {withPhoto.map((c) => (
            <li key={c.id} className="overflow-hidden rounded-card border border-line bg-paper">
              <img src={optimizeImage(c.photoUrl, 'card')} alt={`Prato feito por ${c.user.name}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="p-4">
                <p className="font-semibold">
                  {c.user.name}
                  {c.mine && <span className="ml-2 rounded-full bg-saffron px-2.5 py-0.5 text-xs font-bold">Você</span>}
                </p>
                {c.note && <p className="mt-1 whitespace-pre-line text-[15px] text-roast">{c.note}</p>}
                {!c.mine && <ReportButton kind="cook" targetId={c.id} label="Denunciar" className="mt-2" />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
