import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, Phone, Search, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { ApiError, apiRequest } from '@/utils/api';
import { STATUS_CONFIG } from '@/utils/belt';
import type {
  Athlete,
  AthletesListResponse,
  ClassAthlete,
  ClassGroup,
  WaitlistEntry,
  WaitlistResponse,
} from '@/types';

interface ClassStudentsModalProps {
  classGroup: ClassGroup | null;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
}

async function fetchActiveAthletes(): Promise<Athlete[]> {
  const pageSize = 100;
  let page = 1;
  let totalPages = 1;
  let all: Athlete[] = [];

  do {
    const data = await apiRequest<AthletesListResponse>(
      `/api/athletes?status=ACTIVE&page=${page}&pageSize=${pageSize}`
    );
    all = all.concat(data.athletes);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return all;
}

export function ClassStudentsModal({
  classGroup,
  canManage,
  onClose,
  onChanged,
}: ClassStudentsModalProps) {
  const [linked, setLinked] = useState<ClassAthlete[]>([]);
  const [activeAthletes, setActiveAthletes] = useState<Athlete[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [waitlistCapacity, setWaitlistCapacity] = useState<number | null>(null);
  const [fullError, setFullError] = useState<{ message: string; ids: string[] } | null>(null);

  const classGroupId = classGroup?.id ?? null;

  const loadWaitlist = useCallback(async () => {
    if (!classGroupId) return;
    const data = await apiRequest<WaitlistResponse>(`/api/classes/${classGroupId}/waitlist`);
    setWaitlist(data.waitlist);
    setWaitlistCapacity(data.capacity);
  }, [classGroupId]);

  const loadLinked = useCallback(async () => {
    if (!classGroupId) return;
    const data = await apiRequest<{ athletes: ClassAthlete[] }>(
      `/api/classes/${classGroupId}/athletes`
    );
    setLinked(data.athletes);
    await loadWaitlist();
  }, [classGroupId, loadWaitlist]);

  useEffect(() => {
    if (!classGroupId) return;
    let cancelled = false;
    setLoading(true);
    setSearch('');
    setSelectedIds([]);
    setFullError(null);

    Promise.all([
      apiRequest<{ athletes: ClassAthlete[] }>(`/api/classes/${classGroupId}/athletes`),
      apiRequest<WaitlistResponse>(`/api/classes/${classGroupId}/waitlist`),
      canManage ? fetchActiveAthletes() : Promise.resolve<Athlete[]>([]),
    ])
      .then(([linkedRes, waitlistRes, athletesRes]) => {
        if (cancelled) return;
        setLinked(linkedRes.athletes);
        setWaitlist(waitlistRes.waitlist);
        setWaitlistCapacity(waitlistRes.capacity);
        setActiveAthletes(athletesRes);
      })
      .catch((error) => {
        if (cancelled) return;
        toast.error(error instanceof Error ? error.message : 'Erro ao carregar alunos da turma.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [classGroupId, canManage]);

  const linkedIds = useMemo(() => new Set(linked.map((a) => a.id)), [linked]);

  const availableAthletes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return activeAthletes
      .filter((a) => !linkedIds.has(a.id))
      .filter(
        (a) =>
          !term ||
          a.fullName.toLowerCase().includes(term) ||
          (a.nickname && a.nickname.toLowerCase().includes(term))
      );
  }, [activeAthletes, linkedIds, search]);

  const toggleSelected = (athleteId: string) => {
    setSelectedIds((prev) =>
      prev.includes(athleteId) ? prev.filter((id) => id !== athleteId) : [...prev, athleteId]
    );
  };

  const handleAddSelected = async (waitlist = false) => {
    if (!classGroupId || selectedIds.length === 0) return;
    setIsAdding(true);
    try {
      const res = await apiRequest<{ message: string; waitlistedCount?: number }>(
        `/api/classes/${classGroupId}/athletes`,
        {
          method: 'POST',
          body: JSON.stringify({ athleteIds: selectedIds, ...(waitlist ? { waitlist: true } : {}) }),
        }
      );
      if (res.waitlistedCount && res.waitlistedCount > 0) {
        toast.info(
          res.waitlistedCount === 1
            ? 'Turma cheia: aluno adicionado à lista de espera.'
            : `Turma cheia: ${res.waitlistedCount} alunos adicionados à lista de espera.`
        );
      } else {
        toast.success(
          selectedIds.length === 1
            ? 'Aluno vinculado à turma.'
            : `${selectedIds.length} alunos vinculados à turma.`
        );
      }
      setSelectedIds([]);
      setFullError(null);
      await loadLinked();
      await onChanged();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CLASS_FULL') {
        setFullError({ message: error.message, ids: [...selectedIds] });
      } else {
        toast.error(error instanceof Error ? error.message : 'Erro ao vincular alunos.');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemove = async (athlete: ClassAthlete) => {
    if (!classGroupId) return;
    setBusyId(athlete.id);
    try {
      const res = await apiRequest<{
        waitlistNotified?: { fullName: string; phone: string | null; position: number } | null;
      }>(`/api/classes/${classGroupId}/athletes/${athlete.id}`, {
        method: 'DELETE',
      });
      toast.success(`${athlete.fullName} desvinculado da turma.`);
      if (res.waitlistNotified) {
        toast.info(
          `Vaga aberta! Próximo da lista de espera: ${res.waitlistNotified.fullName}${
            res.waitlistNotified.phone ? ` (${res.waitlistNotified.phone})` : ''
          } — posição ${res.waitlistNotified.position}.`,
          { duration: 8000 }
        );
      }
      setSelectedIds((prev) => prev.filter((id) => id !== athlete.id));
      await loadLinked();
      await onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao desvincular aluno.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveFromWaitlist = async (entry: WaitlistEntry) => {
    if (!classGroupId) return;
    setBusyId(entry.athlete.id);
    try {
      await apiRequest(`/api/classes/${classGroupId}/waitlist/${entry.athlete.id}`, {
        method: 'DELETE',
      });
      toast.success(`${entry.athlete.fullName} removido da lista de espera.`);
      await loadWaitlist();
      await onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao remover da lista de espera.');
    } finally {
      setBusyId(null);
    }
  };

  if (!classGroup) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={isAdding ? undefined : onClose}
      />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
          <div>
            <h2 className="text-lg font-bold">Alunos da turma</h2>
            <p className="text-xs text-neutral-400">
              {classGroup.name} · {classGroup.daysOfWeek} · {classGroup.startTime}–{classGroup.endTime}
              {waitlistCapacity !== null && (
                <>
                  {' '}·{' '}
                  <span
                    className={
                      linked.length >= waitlistCapacity ? 'font-semibold text-red-300' : 'text-neutral-300'
                    }
                  >
                    {linked.length}/{waitlistCapacity} vagas
                    {linked.length >= waitlistCapacity ? ' (cheia)' : ''}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isAdding}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Alunos vinculados */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
              <Users className="h-3.5 w-3.5" />
              Alunos vinculados ({linked.length})
            </h3>

            {loading ? (
              <p className="py-6 text-center text-sm text-slate-500">Carregando alunos...</p>
            ) : linked.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <Users className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">
                  Nenhum aluno vinculado a esta turma
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {canManage
                    ? 'Selecione alunos ativos abaixo para vincular à turma.'
                    : 'Aguarde o administrador vincular alunos a esta turma.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {linked.map((athlete) => {
                  const statusCfg = STATUS_CONFIG[athlete.status];
                  const isBusy = busyId === athlete.id;
                  return (
                    <li
                      key={athlete.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {athlete.photoUrl ? (
                          <img
                            src={athlete.photoUrl}
                            alt={athlete.fullName}
                            className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kp-black text-xs font-bold text-white">
                            {athlete.fullName
                              .split(' ')
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join('')
                              .toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {athlete.fullName}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusCfg.className}`}
                            >
                              {statusCfg.label}
                            </span>
                            {athlete.phone && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Phone className="h-3 w-3" />
                                {athlete.phone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleRemove(athlete)}
                          disabled={isBusy || isAdding}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-kp-red transition-colors hover:bg-red-100 disabled:opacity-60"
                          title="Desvincular aluno da turma"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UserMinus className="h-3.5 w-3.5" />
                          )}
                          Desvincular
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Lista de espera */}
          {waitlist.length > 0 && (
            <section>
              <h3 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-amber-600">
                <Clock className="h-3.5 w-3.5" />
                Lista de espera ({waitlist.length})
              </h3>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-amber-200 bg-amber-50/40">
                {waitlist.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                        {entry.position}º
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {entry.athlete.fullName}
                          {entry.notifiedAt && (
                            <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                              Avisado
                            </span>
                          )}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <BeltBadge belt={entry.athlete.belt} stripes={entry.athlete.stripes} />
                          {entry.athlete.phone && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Phone className="h-3 w-3" />
                              {entry.athlete.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleRemoveFromWaitlist(entry)}
                        disabled={busyId === entry.athlete.id || isAdding}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-60"
                        title="Remover da lista de espera"
                      >
                        {busyId === entry.athlete.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        Remover
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Adicionar alunos */}
          {canManage && (
            <section>
              <h3 className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                <UserPlus className="h-3.5 w-3.5" />
                Adicionar alunos ativos
              </h3>

              {fullError && (
                <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:flex-row sm:items-center sm:justify-between">
                  <p>{fullError.message}</p>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFullError(null)}
                      className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddSelected(true)}
                      disabled={isAdding}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      {isAdding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Entrar na lista de espera ({fullError.ids.length})
                    </button>
                  </div>
                </div>
              )}

              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar atleta ativo por nome ou apelido..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
                />
              </div>

              {loading ? (
                <p className="py-4 text-center text-sm text-slate-500">Carregando atletas...</p>
              ) : availableAthletes.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                  {search.trim()
                    ? 'Nenhum atleta ativo encontrado com essa busca.'
                    : 'Todos os atletas ativos já estão vinculados a esta turma.'}
                </p>
              ) : (
                <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 p-2">
                  {availableAthletes.map((athlete) => {
                    const checked = selectedIds.includes(athlete.id);
                    return (
                      <label
                        key={athlete.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 transition-colors ${
                          checked
                            ? 'border-kp-red/40 bg-red-50/60'
                            : 'border-transparent hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelected(athlete.id)}
                            className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-slate-800">
                              {athlete.fullName}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {athlete.nickname ? `"${athlete.nickname}" · ` : ''}
                              {athlete.phone || 'Sem telefone'}
                            </span>
                          </span>
                        </span>
                        <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="mt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isAdding}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => handleAddSelected(false)}
                  disabled={selectedIds.length === 0 || isAdding}
                  className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {isAdding && <Loader2 className="h-4 w-4 animate-spin" />}
                  Vincular selecionados
                  {selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                </button>
              </div>
            </section>
          )}
        </div>

        {!canManage && (
          <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Fechar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
