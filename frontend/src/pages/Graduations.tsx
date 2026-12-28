import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  History,
  Loader2,
  Settings2,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import type {
  AthleteHistoryResponse,
  Belt,
  GraduationCandidate,
  GraduationsResponse,
} from '@/types';
import { BELT_CONFIG, BELT_ORDER, formatDateBR } from '@/utils/belt';
import { todayLocalISO } from '@/utils/date';

function getNextPromotion(belt: Belt, stripes: number): { belt: Belt; stripes: number } {
  if (stripes < 4) {
    return { belt, stripes: stripes + 1 };
  }
  const idx = BELT_ORDER.indexOf(belt);
  if (idx >= 0 && idx < BELT_ORDER.length - 1) {
    return { belt: BELT_ORDER[idx + 1], stripes: 0 };
  }
  return { belt, stripes: 4 };
}

export function Graduations() {
  const { tenant, hasRole } = useAuth();
  const canPromote = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);
  const canEditSettings = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN']);

  const [data, setData] = useState<GraduationsResponse>({
    classesPerStripe: 30,
    summary: { totalActive: 0, eligibleCount: 0, nearCount: 0 },
    candidates: [],
  });
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'ALL' | 'ELIGIBLE'>('ALL');

  // Settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [targetClasses, setTargetClasses] = useState('30');
  const [savingSettings, setSavingSettings] = useState(false);

  // Promote modal
  const [promoting, setPromoting] = useState<GraduationCandidate | null>(null);
  const [promoBelt, setPromoBelt] = useState<Belt>('WHITE');
  const [promoStripes, setPromoStripes] = useState(1);
  const [promoDate, setPromoDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [promoNotes, setPromoNotes] = useState('');
  const [savingPromo, setSavingPromo] = useState(false);

  // History modal
  const [historyData, setHistoryData] = useState<AthleteHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadGraduations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<GraduationsResponse>('/api/graduations/eligible');
      setData(res);
      setTargetClasses(String(res.classesPerStripe));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar graduações.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGraduations();
  }, [loadGraduations, tenant?.id]);

  const openPromoteModal = (candidate: GraduationCandidate) => {
    const next = getNextPromotion(candidate.athlete.belt, candidate.athlete.stripes);
    setPromoting(candidate);
    setPromoBelt(next.belt);
    setPromoStripes(next.stripes);
    setPromoDate(todayLocalISO());
    setPromoNotes('');
  };

  const handleConfirmPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoting) return;
    setSavingPromo(true);
    try {
      await apiRequest('/api/graduations/promote', {
        method: 'POST',
        body: JSON.stringify({
          athleteId: promoting.athlete.id,
          belt: promoBelt,
          stripes: promoStripes,
          promotedAt: promoDate,
          notes: promoNotes,
        }),
      });
      toast.success(
        `${promoting.athlete.fullName} graduado para faixa ${BELT_CONFIG[promoBelt].label} (${promoStripes}º grau)!`
      );
      setPromoting(null);
      await loadGraduations();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao registrar graduação.');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleOpenHistory = async (athleteId: string) => {
    setLoadingHistory(true);
    setHistoryData(null);
    try {
      const res = await apiRequest<AthleteHistoryResponse>(
        `/api/graduations/athletes/${athleteId}/history`
      );
      setHistoryData(res);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar histórico.');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetClasses);
    if (!Number.isFinite(num) || num < 1) {
      toast.error('Informe uma meta válida (mínimo 1 aula).');
      return;
    }
    setSavingSettings(true);
    try {
      await apiRequest('/api/graduations/settings', {
        method: 'PATCH',
        body: JSON.stringify({ classesPerStripe: Math.round(num) }),
      });
      toast.success('Meta de aulas atualizada.');
      setSettingsOpen(false);
      await loadGraduations();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao salvar meta.');
    } finally {
      setSavingSettings(false);
    }
  };

  const visibleCandidates =
    filterMode === 'ELIGIBLE'
      ? data.candidates.filter((c) => c.isEligible)
      : data.candidates;

  return (
    <Layout
      title="Graduações"
      subtitle={`Elegibilidade por frequência e linha do tempo · ${tenant?.name || ''}`}
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Atletas ativos
            </p>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {data.summary.totalActive}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Prontos p/ avaliação
            </p>
            <p className="mt-2 flex items-center gap-2 text-3xl font-extrabold text-emerald-700">
              {data.summary.eligibleCount}
              <Sparkles className="h-5 w-5" />
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Próximos (≥ 70%)
            </p>
            <p className="mt-2 flex items-center gap-2 text-3xl font-extrabold text-amber-700">
              {data.summary.nearCount}
              <TrendingUp className="h-5 w-5" />
            </p>
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-kp-black p-5 text-white shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                Meta p/ grau
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {data.classesPerStripe}
                <span className="ml-1 text-xs font-normal text-neutral-400">aulas</span>
              </p>
            </div>
            {canEditSettings && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="rounded-xl border border-white/15 bg-white/10 p-2.5 text-white transition-colors hover:bg-kp-red"
                title="Ajustar meta de aulas"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('ALL')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              filterMode === 'ALL'
                ? 'bg-kp-black text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Todos ({data.candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('ELIGIBLE')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              filterMode === 'ELIGIBLE'
                ? 'bg-kp-red text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Prontos ({data.summary.eligibleCount})
          </button>
        </div>

        {/* Candidates List */}
        {loading ? (
          <p className="text-sm text-slate-500">Calculando elegibilidade...</p>
        ) : visibleCandidates.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 shadow-sm">
            <Award className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            {filterMode === 'ELIGIBLE'
              ? 'Nenhum atleta atingiu a meta de aulas ainda.'
              : 'Nenhum atleta ativo cadastrado.'}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleCandidates.map((c) => (
              <div
                key={c.athlete.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md ${
                  c.isEligible ? 'border-emerald-300' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {c.athlete.photoUrl ? (
                      <img
                        src={c.athlete.photoUrl}
                        alt={c.athlete.fullName}
                        className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-kp-black text-xs font-bold text-white">
                        {c.athlete.fullName
                          .split(' ')
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {c.athlete.fullName}
                      </p>
                      <div className="mt-1">
                        <BeltBadge belt={c.athlete.belt} stripes={c.athlete.stripes} />
                      </div>
                    </div>
                  </div>

                  {c.isEligible && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pronto!
                    </span>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">
                      Aulas desde a última graduação:{' '}
                      <strong className="text-slate-900">
                        {c.classesSincePromotion} / {c.classesPerStripe}
                      </strong>
                    </span>
                    <span className="font-bold text-slate-700">{c.progressPercent}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        c.isEligible ? 'bg-emerald-500' : 'bg-kp-red'
                      }`}
                      style={{ width: `${c.progressPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Total acumulado: {c.totalClasses} aula(s) · Última graduação:{' '}
                    {c.lastPromotionAt ? formatDateBR(c.lastPromotionAt) : '—'}
                  </p>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenHistory(c.athlete.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <History className="h-3.5 w-3.5" />
                    Histórico
                  </button>
                  {canPromote && (
                    <button
                      type="button"
                      onClick={() => openPromoteModal(c)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-kp-black px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-kp-red"
                    >
                      <Award className="h-3.5 w-3.5" />
                      Promover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Promote Modal */}
      {promoting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={savingPromo ? undefined : () => setPromoting(null)}
          />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">Registrar graduação</h2>
                <p className="text-xs text-neutral-400">{promoting.athlete.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPromoting(null)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPromote} className="space-y-4 px-6 py-5">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                <span className="text-slate-500">Graduação atual:</span>
                <BeltBadge belt={promoting.athlete.belt} stripes={promoting.athlete.stripes} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nova faixa
                  </label>
                  <select
                    value={promoBelt}
                    onChange={(e) => setPromoBelt(e.target.value as Belt)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-kp-red focus:bg-white focus:outline-none"
                  >
                    {BELT_ORDER.map((b) => (
                      <option key={b} value={b}>
                        {BELT_CONFIG[b].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Novos graus
                  </label>
                  <select
                    value={promoStripes}
                    onChange={(e) => setPromoStripes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-kp-red focus:bg-white focus:outline-none"
                  >
                    {[0, 1, 2, 3, 4].map((s) => (
                      <option key={s} value={s}>
                        {s === 0 ? 'Sem grau' : `${s}º grau`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Data da graduação
                </label>
                <input
                  type="date"
                  value={promoDate}
                  onChange={(e) => setPromoDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-kp-red focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={promoNotes}
                  onChange={(e) => setPromoNotes(e.target.value)}
                  placeholder="Ex.: Exame semestral / excelente evolução técnica."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-kp-red focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPromoting(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPromo}
                  className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {savingPromo && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirmar graduação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Timeline Modal */}
      {(loadingHistory || historyData) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setHistoryData(null)}
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">Histórico de graduação</h2>
                <p className="text-xs text-neutral-400">
                  {historyData?.athlete.fullName || 'Carregando...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryData(null)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {loadingHistory ? (
                <div className="flex items-center justify-center py-8 text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Carregando histórico...
                </div>
              ) : historyData ? (
                <>
                  <div className="grid grid-cols-3 gap-3 text-center text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-slate-500">Total aulas</p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {historyData.totalClasses}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-slate-500">Desde último</p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {historyData.classesSincePromotion}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-slate-500">Meta</p>
                      <p className="mt-1 text-xl font-bold text-kp-red">
                        {historyData.classesPerStripe}
                      </p>
                    </div>
                  </div>

                  {historyData.history.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      Nenhuma promoção registrada ainda na linha do tempo.
                    </p>
                  ) : (
                    <ol className="relative ml-3 space-y-4 border-l-2 border-slate-200 pl-5">
                      {historyData.history.map((item) => (
                        <li key={item.id} className="relative">
                          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-kp-red" />
                          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <BeltBadge belt={item.belt} stripes={item.stripes} />
                              <span className="text-xs font-medium text-slate-500">
                                {formatDateBR(item.promotedAt)}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-600">
                              Por: <strong>{item.promotedBy || '—'}</strong> ·{' '}
                              {item.classesCountAtPromotion} aula(s) no momento
                            </p>
                            {item.notes && (
                              <p className="mt-1 text-xs italic text-slate-500">
                                "{item.notes}"
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSettingsOpen(false)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Meta de aulas por grau
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Define quantas presenças um atleta precisa acumular desde a última promoção
              para aparecer como pronto para avaliação.
            </p>
            <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
              <input
                type="number"
                min={1}
                max={500}
                value={targetClasses}
                onChange={(e) => setTargetClasses(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold focus:border-kp-red focus:bg-white focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-xl bg-kp-red px-4 py-2 text-xs font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {savingSettings ? 'Salvando...' : 'Salvar meta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
