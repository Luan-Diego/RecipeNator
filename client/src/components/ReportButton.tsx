import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fieldClass } from '../pages/Login';
import { REASONS, reportsApi } from '../services/admin';

type Props = { kind: 'recipe' | 'review' | 'cook'; targetId: string; label?: string; className?: string };

/** "Denunciar": abre um pequeno formulário com o motivo. Exige login. */
export default function ReportButton({ kind, targetId, label = 'Denunciar', className = '' }: Props) {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('spam');
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    setError('');
    try {
      await reportsApi.send(kind, targetId, reason, note);
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar.');
      setState('idle');
    }
  }

  if (state === 'sent') return <span role="status" className="text-[14px] text-cacau">Denúncia enviada. Obrigado por avisar.</span>;

  return (
    <div className={`print:hidden ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="text-[14px] font-semibold text-cacau underline underline-offset-2 hover:text-chili"
      >
        {label}
      </button>
      {open &&
        (user ? (
          <form onSubmit={onSubmit} className="mt-2 flex max-w-sm flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
            <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
              Motivo
              <select value={reason} onChange={(e) => setReason(e.target.value)} className={`${fieldClass} font-normal`}>
                {REASONS.map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[15px] font-semibold">
              Detalhes (opcional)
              <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={`${fieldClass} font-normal`} />
            </label>
            {error && (
              <p role="alert" className="text-sm text-chili">
                {error}
              </p>
            )}
            <button type="submit" disabled={state === 'busy'} className="btn-dark w-fit disabled:opacity-60">
              Enviar denúncia
            </button>
          </form>
        ) : (
          <p className="mt-2 text-[14px] text-cacau">
            <Link to="/login" state={{ from: location.pathname }} className="font-semibold underline">
              Entre
            </Link>{' '}
            para denunciar.
          </p>
        ))}
    </div>
  );
}
