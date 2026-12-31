import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Flame,
  Loader2,
  Snowflake,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, downloadFile } from '@/utils/api';
import { todayLocalISO } from '@/utils/date';
import type { OccupancyReport, OccupancyRow } from '@/types';

function defaultFrom(): string {
  const date = new Date();
  date.setDate(date.getDate() - 29);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatPercent(value: number | null): string {
  if (value === null || value === undefined) return '—';
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

function OccupancyBar({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-slate-400">Sem vagas</span>;
  const width = Math.min(100, Math.max(0, value));
  const color = value >= 90 ? 'bg-kp-red' : value >= 60 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-700">{formatPercent(value)}</span>
    </div>
  );
}

function RankingList({
  title,
  icon,
  rows,
  tone,
}: {
  title: string;
  icon: React.ReactNode;
  rows: OccupancyRow[];
  tone: 'hot' | 'cold';
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
        {icon}
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400">Sem aulas no período selecionado.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, index) => (
            <li key={row.classGroupId} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    tone === 'hot'
                      ? 'bg-red-50 text-kp-red'
                      : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-800">{row.name}</span>
                  <span className="block text-[11px] text-slate-500">
                    {row.daysOfWeek} · {row.startTime}–{row.endTime}
                  </span>
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-bold text-slate-900">
                  {row.averageAttendance.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
                </span>
                <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                  média/aula
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function Reports() {
  const { tenant } = useAuth();
  const [from, setFrom] = useState(defaultFrom());
  const [to, setTo] = useState(todayLocalISO());
  const [report, setReport] = useState<OccupancyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const loadReport = useCallback(async () => {
    if (from > to) {
      toast.error('A data inicial não pode ser maior que a data final.');
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ from, to });
      const res = await apiRequest<OccupancyReport>(`/api/reports/occupancy?${params.toString()}`);
      setReport(res);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar relatório.');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    loadReport();
  }, [loadReport, tenant?.id]);

  const handleExport = async () => {
    if (from > to) {
      toast.error('A data inicial não pode ser maior que a data final.');
      return;
    }
    setIsExporting(true);
    try {
      const params = new URLSearchParams({ from, to });
      await downloadFile(`/api/reports/occupancy/export?${params.toString()}`, 'ocupacao.csv');
      toast.success('Relatório exportado em CSV.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao exportar relatório.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Layout
      title="Relatórios"
      subtitle={`Ocupação das turmas por período · ${tenant?.name || ''}`}
    >
      <div className="space-y-5">
        {/* Filtro de período */}
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <label htmlFor="report-from" className="mb-1 block text-xs font-semibold text-slate-700">
              De
            </label>
            <input
              id="report-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="report-to" className="mb-1 block text-xs font-semibold text-slate-700">
              Até
            </label>
            <input
              id="report-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || loading}
            className="ml-auto inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isExporting ? 'Exportando...' : 'Exportar CSV'}
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Calculando ocupação...
          </div>
        ) : !report ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Não foi possível carregar o relatório.
          </div>
        ) : (
          <>
            {/* Resumo */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Turmas
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.totals.classes}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Aulas no período
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.totals.sessions}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Presenças
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {report.totals.attendances}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Média por aula
                </p>
                <p className="mt-1 text-2xl font-extrabold text-kp-red">
                  {report.totals.averageAttendancePerSession.toLocaleString('pt-BR', {
                    maximumFractionDigits: 1,
                  })}
                </p>
              </div>
            </div>

            {/* Mais cheios / mais ociosos */}
            <div className="grid gap-4 lg:grid-cols-2">
              <RankingList
                title="Horários mais cheios"
                icon={<Flame className="h-3.5 w-3.5 text-kp-red" />}
                rows={report.busiest}
                tone="hot"
              />
              <RankingList
                title="Horários mais ociosos"
                icon={<Snowflake className="h-3.5 w-3.5 text-sky-600" />}
                rows={report.idlest}
                tone="cold"
              />
            </div>

            {/* Tabela por turma */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
                <BarChart3 className="h-4 w-4 text-kp-red" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Ocupação por turma · {report.period.from.split('-').reverse().join('/')} a{' '}
                  {report.period.to.split('-').reverse().join('/')} ({report.period.days} dias)
                </h3>
              </div>
              {report.rows.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-slate-500">
                  Nenhuma turma cadastrada nesta unidade.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Turma</th>
                        <th className="px-4 py-2.5">Dias / horário</th>
                        <th className="px-4 py-2.5">Alunos / vagas</th>
                        <th className="px-4 py-2.5 text-right">Aulas</th>
                        <th className="px-4 py-2.5 text-right">Presenças</th>
                        <th className="px-4 py-2.5 text-right">Média/aula</th>
                        <th className="px-4 py-2.5">Ocupação</th>
                        <th className="px-4 py-2.5">Vínculos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.rows.map((row) => (
                        <tr key={row.classGroupId} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{row.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {row.instructorName || 'Sem instrutor'}
                              {row.room ? ` · ${row.room}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <p>{row.daysOfWeek || '—'}</p>
                            <p className="text-slate-400">
                              {row.startTime}–{row.endTime}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <Users className="h-3.5 w-3.5 text-slate-400" />
                              {row.enrolledCount}
                              {row.capacity !== null ? ` / ${row.capacity}` : ''}
                            </span>
                            {row.isFull && (
                              <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-kp-red">
                                Cheia
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-medium text-slate-700">
                            {row.sessions}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-medium text-slate-700">
                            {row.attendances}
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-bold text-slate-900">
                            {row.averageAttendance.toLocaleString('pt-BR', {
                              maximumFractionDigits: 1,
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <OccupancyBar value={row.occupancyRate} />
                          </td>
                          <td className="px-4 py-3">
                            <OccupancyBar value={row.enrollmentRate} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
                Ocupação = média de presenças por aula ÷ vagas da turma. Vínculos = alunos vinculados
                ÷ vagas. Turmas sem vagas definidas mostram apenas a média de presença.
              </p>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
