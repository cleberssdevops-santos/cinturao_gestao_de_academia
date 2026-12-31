const DAY_MS = 24 * 60 * 60 * 1000;

function dayToUtc(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function diffDays(a: string, b: string): number {
  return Math.round((dayToUtc(a) - dayToUtc(b)) / DAY_MS);
}

/**
 * Sequência de treinos a partir dos dias distintos treinados (YYYY-MM-DD, ordem decrescente).
 * - current: sequência atual, considerando o último treino até 7 dias atrás e folga de até 4 dias entre treinos.
 * - best: recorde pessoal de sequência (mesma regra de folga, sem limite de recência).
 */
export function computeStreaks(
  distinctDaysDesc: string[],
  todayISO: string
): { current: number; best: number } {
  if (distinctDaysDesc.length === 0) return { current: 0, best: 0 };

  let current = 0;
  const last = distinctDaysDesc[0];
  if (diffDays(todayISO, last) <= 7) {
    current = 1;
    for (let i = 1; i < distinctDaysDesc.length; i += 1) {
      if (diffDays(distinctDaysDesc[i - 1], distinctDaysDesc[i]) <= 4) {
        current += 1;
      } else {
        break;
      }
    }
  }

  let best = 0;
  let run = 1;
  for (let i = 1; i < distinctDaysDesc.length; i += 1) {
    if (diffDays(distinctDaysDesc[i - 1], distinctDaysDesc[i]) <= 4) {
      run += 1;
    } else {
      best = Math.max(best, run);
      run = 1;
    }
  }
  best = Math.max(best, run);

  return { current, best };
}
