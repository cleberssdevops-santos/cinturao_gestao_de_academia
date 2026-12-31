import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  History,
  Loader2,
  Settings2,
  SlidersHorizontal,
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
  GraduationCriterion,
  GraduationRule,
  GraduationRulesResponse,
  GraduationsResponse,
} from '@/types';
import { BELT_CONFIG, BELT_ORDER, formatDateBR } from '@/utils/belt';
import { todayLocalISO } from '@/utils/date';

const AGE_GROUP_LABEL: Record<string, string> = {
  CHILD: 'Infantil',
  ADULT: 'Adulto',
};

function CriteriaChips({ criteria }: { criteria: GraduationCriterion[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {criteria.map((cr) => (
        <span
          key={cr.key}
          title={cr.reason || `${cr.current} (meta: ${cr.target})`}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            cr.met ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {cr.met ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
          {cr.label}: {cr.current}
        </span>
      ))}
    </div>
  );
}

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

  // Rules modal (por faixa e faixa etária)
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rules, setRules] = useState<GraduationRule[]>([]);
  const [defaultClassesPerStripe, setDefaultClassesPerStripe] = useState(30);
  const [loadingRules, setLoadingRules] = useState(false);
  const [savingRules, setSavingRules] = useState(false);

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

  const handleOpenRules = async () => {
    setLoadingRules(true);
    setRulesOpen(true);
    try {
      const res = await apiRequest<GraduationRulesResponse>('/api/graduations/rules');
      setRules(res.rules);
      setDefaultClassesPerStripe(res.defaultClassesPerStripe);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar regras.');
      setRulesOpen(false);
    } finally {
      setLoadingRules(false);
    }
  };

  const updateRule = (index: number, patch: Partial<GraduationRule>) => {
    setRules((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      await apiRequest('/api/graduations/rules', {
        method: 'PUT',
        body: JSON.stringify({
          rules: rules.map((r) => ({
            belt: r.belt,
            ageGroup: r.ageGroup,
            classesPerStripe: Number(r.classesPerStripe) || 1,
            minMonthsInBelt: Number(r.minMonthsInBelt) || 0,
            minTechnicalScore: r.minTechnicalScore,
            minBehaviorScore: r.minBehaviorScore,
            requireCompetition: Boolean(r.requireCompetition),
          })),
        }),
      });
      toast.success('Regras de graduação atualizadas.');
      setRulesOpen(false);
      await loadGraduations();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao salvar regras.');
    } finally {
      setSavingRules(false);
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
                Meta padrão p/ grau
              </p>
              <p className="mt-2 text-3xl font-extrabold">
                {data.classesPerStripe}
                <span className="ml-1 text-xs font-normal text-neutral-400">aulas</span>
              </p>
            </div>
            {canEditSettings && (
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenRules}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-kp-red"
                  title="Regras por faixa e faixa etária"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Regras
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-kp-red"
                  title="Ajustar meta padrão de aulas"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Meta
                </button>
              </div>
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
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <BeltBadge belt={c.athlete.belt} stripes={c.athlete.stripes} />
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {AGE_GROUP_LABEL[c.ageGroup] || c.ageGroup}
                        </span>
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

                {/* Critérios da regra (faixa + faixa etária) */}
                {c.criteria && c.criteria.length > 0 && (
                  <div className="mt-3">
                    <CriteriaChips criteria={c.criteria} />
                    {!c.isEligible && c.criteria.some((cr) => cr.required && !cr.met) && (
                      <p className="mt-2 text-[11px] font-medium text-amber-700">
                        Falta:{' '}
                        {c.criteria
                          .filter((cr) => cr.required && !cr.met)
                          .map((cr) => cr.reason)
                          .filter(Boolean)
                          .join(' ')}
                      </p>
                    )}
                  </div>
                )}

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

                  {historyData.criteria && historyData.criteria.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-slate-600">
                        Critérios · {AGE_GROUP_LABEL[historyData.ageGroup] || historyData.ageGroup} ·
                        faixa {BELT_CONFIG[historyData.athlete.belt].label}
                      </p>
                      <CriteriaChips criteria={historyData.criteria} />
                      {!historyData.isEligible && (
                        <p className="mt-2 text-[11px] font-medium text-amber-700">
                          Falta:{' '}
                          {historyData.criteria
                            .filter((cr) => cr.required && !cr.met)
                            .map((cr) => cr.reason)
                            .filter(Boolean)
                            .join(' ')}
                        </p>
                      )}
                    </div>
                  )}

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
                              Por:{' '}
                              <strong>{item.promotedByUser?.name || item.promotedBy || '—'}</strong>
                              {item.promotedByUser && (
                                <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                  usuário vinculado
                                </span>
                              )}{' '}
                              · {item.classesCountAtPromotion} aula(s) no momento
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

      {/* Rules Modal */}
      {rulesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={savingRules ? undefined : () => setRulesOpen(false)}
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">Regras de graduação</h2>
                <p className="text-xs text-neutral-400">
                  Metas e critérios por faixa e faixa etária (infantil até 15 anos · adulto 16+)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingRules ? (
              <div className="flex items-center justify-center gap-2 px-6 py-12 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando regras...
              </div>
            ) : (
              <form onSubmit={handleSaveRules} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                  <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    Regras não configuradas usam a meta padrão da unidade (
                    <strong>{defaultClassesPerStripe} aulas</strong>). Notas de avaliação vão de 0 a
                    10; deixe em branco para não exigir.
                  </p>

                  {(['CHILD', 'ADULT'] as const).map((group) => (
                    <div key={group}>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                        {group === 'CHILD'
                          ? 'Faixas infantis (branca, cinza, amarela, laranja, verde)'
                          : 'Faixas adultas (branca, azul, roxa, marrom, preta)'}
                      </p>
                      <div className="overflow-x-auto rounded-2xl border border-slate-200">
                        <table className="w-full min-w-[760px] text-left text-xs">
                          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                            <tr>
                              <th className="px-3 py-2">Faixa</th>
                              <th className="px-3 py-2">Aulas/grau</th>
                              <th className="px-3 py-2">Tempo mín. (meses)</th>
                              <th className="px-3 py-2">Nota técnica mín.</th>
                              <th className="px-3 py-2">Comportamento mín.</th>
                              <th className="px-3 py-2">Exigir competição</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rules.map((rule, index) => {
                              if (rule.ageGroup !== group) return null;
                              return (
                                <tr key={`${rule.belt}-${rule.ageGroup}`} className="border-t border-slate-100">
                                  <td className="px-3 py-2 font-semibold text-slate-800">
                                    {BELT_CONFIG[rule.belt].label}
                                    {rule.configured === false && (
                                      <span className="ml-1 text-[10px] font-normal text-slate-400">
                                        (padrão)
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2">
                                    <input
                                      type="number"
                                      min={1}
                                      max={500}
                                      value={rule.classesPerStripe}
                                      onChange={(e) =>
                                        updateRule(index, {
                                          classesPerStripe: Number(e.target.value),
                                        })
                                      }
                                      className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs focus:border-kp-red focus:bg-white focus:outline-none"
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    <input
                                      type="number"
                                      min={0}
                                      max={240}
                                      value={rule.minMonthsInBelt}
                                      onChange={(e) =>
                                        updateRule(index, {
                                          minMonthsInBelt: Number(e.target.value),
                                        })
                                      }
                                      className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs focus:border-kp-red focus:bg-white focus:outline-none"
                                    />
                                  </td>
                                  <td className="px-3 py-2">
                                    <select
                                      value={rule.minTechnicalScore ?? ''}
                                      onChange={(e) =>
                                        updateRule(index, {
                                          minTechnicalScore:
                                            e.target.value === '' ? null : Number(e.target.value),
                                        })
                                      }
                                      className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs focus:border-kp-red focus:bg-white focus:outline-none"
                                    >
                                      <option value="">Não exigir</option>
                                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                        <option key={n} value={n}>
                                          {n}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="px-3 py-2">
                                    <select
                                      value={rule.minBehaviorScore ?? ''}
                                      onChange={(e) =>
                                        updateRule(index, {
                                          minBehaviorScore:
                                            e.target.value === '' ? null : Number(e.target.value),
                                        })
                                      }
                                      className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs focus:border-kp-red focus:bg-white focus:outline-none"
                                    >
                                      <option value="">Não exigir</option>
                                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                        <option key={n} value={n}>
                                          {n}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="px-3 py-2">
                                    <input
                                      type="checkbox"
                                      checked={rule.requireCompetition}
                                      onChange={(e) =>
                                        updateRule(index, {
                                          requireCompetition: e.target.checked,
                                        })
                                      }
                                      className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
                  <button
                    type="button"
                    onClick={() => setRulesOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingRules}
                    className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                  >
                    {savingRules && <Loader2 className="h-4 w-4 animate-spin" />}
                    Salvar regras
                  </button>
                </div>
              </form>
            )}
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
