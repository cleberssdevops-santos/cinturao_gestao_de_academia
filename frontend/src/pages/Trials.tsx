import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import { BELT_CONFIG, BELT_ORDER, formatDateBR } from '@/utils/belt';
import { todayLocalISO } from '@/utils/date';
import type { Belt, ClassGroup, TrialItem, TrialStatus, TrialsResponse } from '@/types';

const STATUS_META: Record<TrialStatus, { label: string; className: string }> = {
  SCHEDULED: { label: 'Agendado', className: 'border-blue-200 bg-blue-50 text-blue-700' },
  ATTENDED: { label: 'Compareceu', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  ENROLLED: { label: 'Matriculado', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  DECLINED: { label: 'Desistiu', className: 'border-slate-200 bg-slate-100 text-slate-600' },
};

const SOURCE_SUGGESTIONS = [
  'Instagram',
  'Indicação de aluno',
  'Passou na frente',
  'Google',
  'Facebook',
  'WhatsApp',
  'Outro',
];

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10';
const labelClass = 'mb-1.5 block text-xs font-semibold text-slate-700';

interface TrialFormState {
  fullName: string;
  phone: string;
  email: string;
  source: string;
  classGroupId: string;
  scheduledDate: string;
  notes: string;
}

function emptyForm(): TrialFormState {
  return {
    fullName: '',
    phone: '',
    email: '',
    source: '',
    classGroupId: '',
    scheduledDate: todayLocalISO(),
    notes: '',
  };
}

export function Trials() {
  const navigate = useNavigate();
  const { tenant, hasRole } = useAuth();
  const canManage = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);

  const [data, setData] = useState<TrialsResponse>({
    trials: [],
    summary: { total: 0, scheduled: 0, attended: 0, enrolled: 0, declined: 0 },
  });
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | TrialStatus>('ALL');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TrialItem | null>(null);
  const [form, setForm] = useState<TrialFormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<TrialItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [converting, setConverting] = useState<TrialItem | null>(null);
  const [convertClassId, setConvertClassId] = useState('');
  const [convertBelt, setConvertBelt] = useState<Belt>('WHITE');
  const [convertDate, setConvertDate] = useState(todayLocalISO());
  const [isConverting, setIsConverting] = useState(false);

  const loadTrials = useCallback(async () => {
    setLoading(true);
    try {
      const query = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await apiRequest<TrialsResponse>(`/api/trials${query}`);
      setData(res);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar aulas experimentais.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadTrials();
  }, [loadTrials, tenant?.id]);

  useEffect(() => {
    apiRequest<{ classes: ClassGroup[] }>('/api/classes')
      .then((res) => setClasses(res.classes.filter((c) => c.isActive)))
      .catch(() => setClasses([]));
  }, [tenant?.id]);

  const visibleTrials = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data.trials;
    return data.trials.filter(
      (t) =>
        t.fullName.toLowerCase().includes(term) ||
        t.phone.toLowerCase().includes(term) ||
        (t.email && t.email.toLowerCase().includes(term))
    );
  }, [data.trials, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (trial: TrialItem) => {
    setEditing(trial);
    setForm({
      fullName: trial.fullName,
      phone: trial.phone,
      email: trial.email || '',
      source: trial.source || '',
      classGroupId: trial.classGroupId || '',
      scheduledDate: trial.scheduledDate.slice(0, 10),
      notes: trial.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.fullName.trim().length < 2) {
      toast.error('Informe o nome do interessado.');
      return;
    }
    if (form.phone.trim().length < 8) {
      toast.error('Informe um telefone válido.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        source: form.source.trim(),
        classGroupId: form.classGroupId || '',
        scheduledDate: form.scheduledDate,
        notes: form.notes.trim(),
      };
      if (editing) {
        await apiRequest(`/api/trials/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Aula experimental atualizada.');
      } else {
        await apiRequest('/api/trials', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Aula experimental agendada.');
      }
      setModalOpen(false);
      await loadTrials();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao salvar aula experimental.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (trial: TrialItem, status: TrialStatus) => {
    setBusyId(trial.id);
    try {
      await apiRequest(`/api/trials/${trial.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Situação atualizada: ${STATUS_META[status].label}.`);
      await loadTrials();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao atualizar situação.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/trials/${deleting.id}`, { method: 'DELETE' });
      toast.success('Aula experimental removida.');
      setDeleting(null);
      await loadTrials();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao remover aula experimental.');
    } finally {
      setIsDeleting(false);
    }
  };

  const openConvert = (trial: TrialItem) => {
    setConverting(trial);
    setConvertClassId(trial.classGroupId || '');
    setConvertBelt('WHITE');
    setConvertDate(todayLocalISO());
  };

  const handleConvert = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!converting) return;
    setIsConverting(true);
    try {
      const res = await apiRequest<{
        message: string;
        athlete: { id: string };
        enrolled: boolean;
        classFull: boolean;
      }>(`/api/trials/${converting.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          classGroupId: convertClassId || '',
          belt: convertBelt,
          enrollmentDate: convertDate,
        }),
      });
      if (res.classFull) {
        toast.warning(res.message, { duration: 8000 });
      } else {
        toast.success(res.message);
      }
      setConverting(null);
      await loadTrials();
      navigate(`/athletes/${res.athlete.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao converter em aluno.');
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <Layout
      title="Aulas experimentais"
      subtitle={`Interessados em conhecer a academia · ${tenant?.name || ''}`}
    >
      <div className="space-y-5">
        {/* Resumo */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Agendados
            </p>
            <p className="mt-1 text-2xl font-extrabold text-blue-700">{data.summary.scheduled}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Compareceram
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{data.summary.attended}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Matriculados
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{data.summary.enrolled}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Desistiram
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-500">{data.summary.declined}</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, telefone ou e-mail..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:outline-none focus:ring-4 focus:ring-kp-red/10"
              />
            </div>
            <select
              aria-label="Filtrar por situação"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TrialStatus)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-kp-red focus:outline-none"
            >
              <option value="ALL">Todas as situações</option>
              <option value="SCHEDULED">Agendado</option>
              <option value="ATTENDED">Compareceu</option>
              <option value="ENROLLED">Matriculado</option>
              <option value="DECLINED">Desistiu</option>
            </select>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-kp-red/25 transition-colors hover:bg-kp-red-dark"
            >
              <Plus className="h-4 w-4" />
              Nova aula experimental
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando aulas experimentais...
          </div>
        ) : visibleTrials.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="font-semibold text-slate-700">Nenhuma aula experimental encontrada</p>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre um interessado para acompanhar do primeiro contato até a matrícula.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleTrials.map((trial) => {
              const meta = STATUS_META[trial.status];
              const isBusy = busyId === trial.id;
              return (
                <div
                  key={trial.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{trial.fullName}</h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {trial.phone}
                        </span>
                        {trial.email && <span>{trial.email}</span>}
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                          {formatDateBR(trial.scheduledDate)}
                          {trial.classGroup
                            ? ` · ${trial.classGroup.name} (${trial.classGroup.startTime}–${trial.classGroup.endTime})`
                            : ' · turma não definida'}
                        </span>
                        {trial.source && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Origem: {trial.source}
                          </span>
                        )}
                      </div>
                      {trial.notes && (
                        <p className="mt-2 whitespace-pre-line text-xs text-slate-500">
                          {trial.notes}
                        </p>
                      )}
                      {trial.athlete && (
                        <button
                          type="button"
                          onClick={() => navigate(`/athletes/${trial.athlete?.id}`)}
                          className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Aluno: {trial.athlete.fullName} — abrir ficha
                        </button>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {trial.status === 'SCHEDULED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateStatus(trial, 'ATTENDED')}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Compareceu
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(trial, 'DECLINED')}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Desistiu
                            </button>
                          </>
                        )}
                        {trial.status === 'ATTENDED' && (
                          <button
                            type="button"
                            onClick={() => updateStatus(trial, 'DECLINED')}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Desistiu
                          </button>
                        )}
                        {!trial.athleteId && (
                          <button
                            type="button"
                            onClick={() => openConvert(trial)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Converter em aluno
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(trial)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(trial)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-kp-red"
                          title="Remover"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal criar/editar */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={saving ? undefined : () => setModalOpen(false)}
          />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">
                  {editing ? 'Editar aula experimental' : 'Nova aula experimental'}
                </h2>
                <p className="text-xs text-neutral-400">{tenant?.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                <div>
                  <label className={labelClass} htmlFor="trial-name">
                    Nome do interessado *
                  </label>
                  <input
                    id="trial-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className={inputClass}
                    placeholder="Ex.: João Pedro Silva"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="trial-phone">
                      Telefone / WhatsApp *
                    </label>
                    <input
                      id="trial-phone"
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className={inputClass}
                      placeholder="(11) 99999-9999"
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="trial-email">
                      E-mail
                    </label>
                    <input
                      id="trial-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={inputClass}
                      placeholder="opcional"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="trial-source">
                      Origem do contato
                    </label>
                    <input
                      id="trial-source"
                      type="text"
                      list="trial-source-list"
                      value={form.source}
                      onChange={(e) => setForm({ ...form, source: e.target.value })}
                      className={inputClass}
                      placeholder="Ex.: Instagram"
                    />
                    <datalist id="trial-source-list">
                      {SOURCE_SUGGESTIONS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="trial-date">
                      Data da aula *
                    </label>
                    <input
                      id="trial-date"
                      type="date"
                      value={form.scheduledDate}
                      onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass} htmlFor="trial-class">
                    Turma
                  </label>
                  <select
                    id="trial-class"
                    value={form.classGroupId}
                    onChange={(e) => setForm({ ...form, classGroupId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Definir depois</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.daysOfWeek} · {c.startTime}–{c.endTime}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="trial-notes">
                    Observações
                  </label>
                  <textarea
                    id="trial-notes"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className={inputClass}
                    placeholder="Ex.: quer experimentar com o filho de 8 anos"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Salvar alterações' : 'Agendar aula'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal converter em aluno */}
      {converting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={isConverting ? undefined : () => setConverting(null)}
          />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">Converter em aluno</h2>
                <p className="text-xs text-neutral-400">{converting.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setConverting(null)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleConvert} className="space-y-4 px-6 py-5">
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                Será criado um aluno ativo com nome, telefone, e-mail e observações já preenchidos.
              </p>
              <div>
                <label className={labelClass} htmlFor="convert-class">
                  Turma
                </label>
                <select
                  id="convert-class"
                  value={convertClassId}
                  onChange={(e) => setConvertClassId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Não vincular agora</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.daysOfWeek} · {c.startTime}–{c.endTime}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="convert-belt">
                    Faixa inicial
                  </label>
                  <select
                    id="convert-belt"
                    value={convertBelt}
                    onChange={(e) => setConvertBelt(e.target.value as Belt)}
                    className={inputClass}
                  >
                    {BELT_ORDER.map((belt) => (
                      <option key={belt} value={belt}>
                        {BELT_CONFIG[belt].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="convert-date">
                    Data de matrícula
                  </label>
                  <input
                    id="convert-date"
                    type="date"
                    value={convertDate}
                    onChange={(e) => setConvertDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setConverting(null)}
                  disabled={isConverting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isConverting}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isConverting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Criar aluno
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remover aula experimental?"
        description={
          deleting
            ? `O registro de ${deleting.fullName} será removido permanentemente.`
            : ''
        }
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Layout>
  );
}
