/** Procura um tempo no texto do passo ("asse por 40 minutos", "1 hora", "10 a 15 min"). Devolve segundos, ou null. */
export function findDuration(step: string): number | null {
  const text = step.toLowerCase();
  if (/meia hora/.test(text)) return 30 * 60;
  const m = text.match(/(\d+(?:[.,]\d+)?)(?:\s*(?:a|à|ou|-|–)\s*\d+(?:[.,]\d+)?)?\s*(horas?|h|minutos?|min|segundos?|seg)\b/);
  if (!m) return null;
  const value = Number(m[1]!.replace(',', '.')); // com faixa ("10 a 15"), usa o menor
  const unit = m[2]!;
  const seconds = unit.startsWith('h') ? value * 3600 : unit.startsWith('s') ? value : value * 60;
  return seconds >= 5 && seconds <= 12 * 3600 ? Math.round(seconds) : null;
}

export function formatClock(total: number): string {
  const s = Math.max(0, Math.ceil(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
