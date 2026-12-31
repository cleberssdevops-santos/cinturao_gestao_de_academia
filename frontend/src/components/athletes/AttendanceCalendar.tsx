import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface AttendanceCalendarProps {
  days: string[];
}

export function AttendanceCalendar({ days }: AttendanceCalendarProps) {
  const trainedSet = useMemo(() => new Set(days), [days]);
  const today = new Date();
  const todayISO = toISO(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, iso: toISO(viewYear, viewMonth, day) });
  }

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const trainedInMonth = days.filter((d) => d.startsWith(monthPrefix)).length;

  const goMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => goMonth(-1)}
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          aria-label="Mês anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-slate-900">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </p>
          <p className="text-[11px] text-slate-500">
            {trainedInMonth} treino(s) no mês
          </p>
        </div>
        <button
          type="button"
          onClick={() => goMonth(1)}
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          aria-label="Próximo mês"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((label) => (
          <span
            key={label}
            className="py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400"
          >
            {label}
          </span>
        ))}
        {cells.map((cell, index) => {
          if (!cell) return <span key={`empty-${index}`} />;
          const trained = trainedSet.has(cell.iso);
          const isToday = cell.iso === todayISO;
          return (
            <span
              key={cell.iso}
              title={trained ? `${cell.day} — treinou` : `${cell.day} — sem treino`}
              className={`flex h-8 items-center justify-center rounded-lg text-xs font-semibold ${
                trained
                  ? 'bg-kp-red text-white shadow-sm'
                  : isToday
                    ? 'border border-kp-red/40 text-slate-700'
                    : 'text-slate-500'
              }`}
            >
              {cell.day}
            </span>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-kp-red" />
          Treinou
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-kp-red/40" />
          Hoje
        </span>
      </div>
    </div>
  );
}
