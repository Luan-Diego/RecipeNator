import { useCallback, useEffect, useRef, useState } from 'react';
import { findDuration, formatClock } from '../utils/stepTimer';

type Props = {
  title: string;
  steps: string[];
  /** Ingredientes já com porções e medidas ajustadas. */
  ingredients: { name: string; text: string }[];
  onClose: () => void;
};

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.2;
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.2);
    });
  } catch {
    /* sem áudio: o aviso na tela basta */
  }
  navigator.vibrate?.([300, 150, 300]);
}

/** Passo a passo em tela cheia: um passo por vez, temporizador quando o texto cita um tempo e tela sempre acesa. */
export default function GuidedMode({ title, steps, ingredients, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Temporizador: guarda o instante final, para continuar certo mesmo se a aba ficar em segundo plano
  const [endAt, setEndAt] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null); // segundos restantes (pausado ou rodando)
  const [finished, setFinished] = useState(false);

  const duration = findDuration(steps[index] ?? '');

  const resetTimer = useCallback(() => {
    setEndAt(null);
    setFinished(false);
    setLeft(null);
  }, []);
  useEffect(resetTimer, [index, resetTimer]);

  useEffect(() => {
    if (endAt === null) return;
    const id = window.setInterval(() => {
      const remaining = (endAt - Date.now()) / 1000;
      if (remaining <= 0) {
        window.clearInterval(id);
        setEndAt(null);
        setLeft(0);
        setFinished(true);
        beep();
      } else {
        setLeft(remaining);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [endAt]);

  // Tela sempre acesa (onde o navegador permite) e teclado
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = () =>
      (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<typeof lock> } }).wakeLock
        ?.request('screen')
        .then((l) => (lock = l))
        .catch(() => undefined);
    void request();
    const onVisible = () => document.visibilityState === 'visible' && void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const last = index === steps.length - 1;
  const go = useCallback((delta: number) => setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + delta))), [steps.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  const running = endAt !== null;
  const shown = left ?? duration ?? 0;
  const btn = 'rounded-full border-[1.5px] border-cream px-6 py-3 text-lg font-semibold disabled:opacity-40';

  return (
    <div role="dialog" aria-modal="true" aria-label={`Modo guiado: ${title}`} className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-espresso text-cream">
      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-10">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold uppercase tracking-wider text-saffron">Modo guiado</div>
          <div className="truncate font-display text-xl">{title}</div>
        </div>
        <div className="flex shrink-0 gap-3">
          <button type="button" aria-expanded={showIngredients} onClick={() => setShowIngredients((s) => !s)} className="rounded-full border-[1.5px] border-cream px-4 py-2 font-semibold">
            Ingredientes
          </button>
          <button ref={closeRef} type="button" onClick={onClose} className="rounded-full bg-cream px-4 py-2 font-semibold text-espresso">
            Sair
          </button>
        </div>
      </header>

      <div className="mx-5 h-1.5 overflow-hidden rounded-full bg-cream/20 sm:mx-10" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1} aria-label="Progresso">
        <div className="h-full bg-saffron transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-5 py-10 sm:px-10">
        {showIngredients && (
          <ul className="max-h-[40vh] overflow-y-auto rounded-card bg-cream/10 p-5 text-lg">
            {ingredients.map((i, n) => (
              <li key={`${i.name}-${n}`} className="flex justify-between gap-4 border-b border-cream/10 py-2 last:border-0">
                <span>{i.name}</span>
                <span className="shrink-0 font-semibold text-saffron">{i.text}</span>
              </li>
            ))}
          </ul>
        )}

        <div>
          <div className="text-lg font-semibold text-saffron">
            Passo {index + 1} de {steps.length}
          </div>
          <p className="mt-3 text-[clamp(24px,4vw,40px)] leading-snug" aria-live="polite">
            {steps[index]}
          </p>
        </div>

        {duration !== null && (
          <div className="flex flex-wrap items-center gap-4 rounded-card bg-cream/10 p-5">
            <div className="font-display text-5xl font-semibold tabular-nums" aria-label="Tempo restante">
              {formatClock(shown)}
            </div>
            <div className="flex flex-wrap gap-3">
              {!running && !finished && (
                <button type="button" className={`${btn} bg-saffron text-espresso`} onClick={() => setEndAt(Date.now() + shown * 1000)}>
                  {left !== null && left < duration ? 'Continuar' : 'Iniciar'}
                </button>
              )}
              {running && (
                <button type="button" className={btn} onClick={() => { setLeft((endAt! - Date.now()) / 1000); setEndAt(null); }}>
                  Pausar
                </button>
              )}
              <button type="button" className={btn} onClick={resetTimer}>
                Zerar
              </button>
            </div>
            {finished && (
              <p role="alert" className="w-full text-2xl font-semibold text-saffron">
                Tempo acabou!
              </p>
            )}
          </div>
        )}
      </main>

      <footer className="flex items-center justify-between gap-4 px-5 pb-8 sm:px-10">
        <button type="button" className={btn} disabled={index === 0} onClick={() => go(-1)}>
          ← Anterior
        </button>
        {last ? (
          <button type="button" className={`${btn} bg-saffron text-espresso`} onClick={onClose}>
            Terminei! 🍽
          </button>
        ) : (
          <button type="button" className={`${btn} bg-saffron text-espresso`} onClick={() => go(1)}>
            Próximo →
          </button>
        )}
      </footer>
    </div>
  );
}
