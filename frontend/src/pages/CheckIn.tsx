import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  HeartPulse,
  QrCode,
  Search,
  Undo2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiRequest, downloadFile } from '@/utils/api';
import { todayLocalISO } from '@/utils/date';
import { WEEKDAY_LONG, classRunsOnISO, weekdayOfISO } from '@/utils/weekdays';
import type { Athlete, AthletesListResponse, AttendanceItem, ClassGroup } from '@/types';

export function CheckIn() {
  const { tenant, hasRole } = useAuth();
  const canCheckIn = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [attendances, setAttendances] = useState<AttendanceItem[]>([]);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => todayLocalISO());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyAthleteId, setBusyAthleteId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [pendingForce, setPendingForce] = useState<Athlete | null>(null);
  const [isForcing, setIsForcing] = useState(false);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );
  const dayMismatch = Boolean(
    selectedClass && selectedDate && !classRunsOnISO(selectedClass.weekDays, selectedDate)
  );

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [clsRes, athRes] = await Promise.all([
        apiRequest<{ classes: ClassGroup[] }>('/api/classes'),
        apiRequest<AthletesListResponse>('/api/athletes?status=ACTIVE&page=1&pageSize=100'),
      ]);
      const activeClasses = clsRes.classes.filter((c) => c.isActive);
      setClasses(activeClasses);
      setAthletes(athRes.athletes);
      setSelectedClassId((prev) =>
        prev && activeClasses.some((c) => c.id === prev)
          ? prev
          : activeClasses[0]?.id || ''
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar dados.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAttendances = useCallback(async () => {
    if (!selectedClassId || !selectedDate) {
      setAttendances([]);
      return;
    }
    try {
      const pageSize = 200;
      let page = 1;
      let totalPages = 1;
      let all: AttendanceItem[] = [];

      do {
        const params = new URLSearchParams({
          date: selectedDate,
          classGroupId: selectedClassId,
          page: String(page),
          pageSize: String(pageSize),
        });
        const data = await apiRequest<{
          attendances: AttendanceItem[];
          pagination: { totalPages: number };
        }>(`/api/attendance?${params.toString()}`);
        all = all.concat(data.attendances);
        totalPages = data.pagination?.totalPages ?? 1;
        page += 1;
      } while (page <= totalPages);

      setAttendances(all);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar presenças.');
    }
  }, [selectedClassId, selectedDate]);

  useEffect(() => {
    loadBase();
  }, [loadBase, tenant?.id]);

  useEffect(() => {
    loadAttendances();
  }, [loadAttendances]);

  const attendanceByAthlete = useMemo(() => {
    const map = new Map<string, AttendanceItem>();
    for (const item of attendances) {
      map.set(item.athleteId, item);
    }
    return map;
  }, [attendances]);

  const filteredAthletes = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return athletes;
    return athletes.filter(
      (a) =>
        a.fullName.toLowerCase().includes(term) ||
        (a.nickname && a.nickname.toLowerCase().includes(term))
    );
  }, [athletes, search]);

  const handleExport = async () => {
    if (!selectedClassId || !selectedDate) {
      toast.error('Selecione turma e data para exportar a presença.');
      return;
    }
    setIsExporting(true);
    try {
      const params = new URLSearchParams({
        date: selectedDate,
        classGroupId: selectedClassId,
      });
      await downloadFile(`/api/attendance/export?${params.toString()}`, 'presencas.csv');
      toast.success('Exportação CSV gerada.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao exportar presenças.');
    } finally {
      setIsExporting(false);
    }
  };

  const registerCheckIn = async (athlete: Athlete, force = false) => {
    const res = await apiRequest<{
      healthWarnings?: { athleteId: string; fullName: string; healthNotes: string }[];
    }>('/api/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify({
        classGroupId: selectedClassId,
        athleteIds: [athlete.id],
        checkInDate: selectedDate,
        ...(force ? { force: true } : {}),
      }),
    });
    toast.success(`Presença registrada: ${athlete.fullName}`);
    if (res.healthWarnings && res.healthWarnings.length > 0) {
      toast.warning(
        `Atenção à saúde de ${res.healthWarnings[0].fullName}: ${res.healthWarnings[0].healthNotes}`,
        { duration: 8000 }
      );
    }
  };

  const handleToggleCheckIn = async (athlete: Athlete) => {
    if (!canCheckIn) {
      toast.error('Seu perfil não tem permissão para registrar presença.');
      return;
    }
    if (!selectedClassId) {
      toast.error('Selecione uma turma antes de registrar presença.');
      return;
    }
    setBusyAthleteId(athlete.id);
    const existing = attendanceByAthlete.get(athlete.id);
    try {
      if (existing) {
        await apiRequest(`/api/attendance/${existing.id}`, { method: 'DELETE' });
        toast.success(`Presença de ${athlete.fullName} desfeita.`);
      } else {
        await registerCheckIn(athlete);
      }
      await loadAttendances();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CLASS_DAY_MISMATCH') {
        setPendingForce(athlete);
      } else {
        toast.error(error instanceof Error ? error.message : 'Erro ao atualizar presença.');
      }
    } finally {
      setBusyAthleteId(null);
    }
  };

  const handleConfirmForce = async () => {
    if (!pendingForce) return;
    setIsForcing(true);
    try {
      await registerCheckIn(pendingForce, true);
      setPendingForce(null);
      await loadAttendances();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao registrar presença.');
    } finally {
      setIsForcing(false);
    }
  };

  return (
    <Layout
      title="Check-in / Presença"
      subtitle={`Chamada rápida em 1 toque · ${tenant?.name || ''}`}
    >
      <div className="space-y-5">
        {/* Controls */}
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Turma
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
            >
              {classes.length === 0 && <option value="">Nenhuma turma ativa</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.startTime}–{c.endTime})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Data da aula
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-end md:col-span-4">
            <div className="flex w-full items-center justify-between rounded-xl bg-kp-black px-4 py-2.5 text-white">
              <div className="flex items-center gap-2 text-xs font-medium text-neutral-300">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Presentes nesta aula
              </div>
              <span className="text-lg font-extrabold">
                {attendances.length}
                <span className="text-xs font-normal text-neutral-400">
                  {' '}
                  / {athletes.length}
                </span>
              </span>
            </div>
          </div>
        </div>

        {dayMismatch && selectedClass && selectedDate && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              A turma <strong>{selectedClass.name}</strong> não acontece em{' '}
              <strong>{WEEKDAY_LONG[weekdayOfISO(selectedDate)]}</strong> (dias:{' '}
              {selectedClass.daysOfWeek || '—'}). O check-in será bloqueado; gestores podem
              registrar mesmo assim.
            </p>
          </div>
        )}

        {/* Search + export */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar atleta ativo por nome ou apelido..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-kp-red focus:outline-none focus:ring-4 focus:ring-kp-red/10"
            />
          </div>
          <Link
            to="/kiosk"
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4" />
            Modo quiosque
          </Link>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || !selectedClassId}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {isExporting ? 'Exportando...' : 'Exportar CSV'}
          </button>
        </div>

        {/* Athlete Check-in Cards */}
        {loading ? (
          <p className="text-sm text-slate-500">Carregando lista de chamada...</p>
        ) : classes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Cadastre uma turma ativa em <strong>Turmas</strong> para iniciar o check-in.
          </div>
        ) : filteredAthletes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            Nenhum atleta ativo encontrado.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAthletes.map((athlete) => {
              const isPresent = attendanceByAthlete.has(athlete.id);
              const isBusy = busyAthleteId === athlete.id;
              return (
                <button
                  key={athlete.id}
                  type="button"
                  disabled={isBusy || !canCheckIn}
                  onClick={() => handleToggleCheckIn(athlete)}
                  title={!canCheckIn ? 'Seu perfil não tem permissão para registrar presença' : undefined}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all disabled:opacity-60 ${
                    isPresent
                      ? 'border-emerald-300 bg-emerald-50/70 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-kp-red/40 hover:shadow-sm'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {athlete.photoUrl ? (
                      <img
                        src={athlete.photoUrl}
                        alt={athlete.fullName}
                        className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kp-black text-xs font-bold text-white">
                        {athlete.fullName
                          .split(' ')
                          .slice(0, 2)
                          .map((p) => p[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {athlete.fullName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                        {athlete.healthNotes && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                            title={`Restrição de saúde: ${athlete.healthNotes}`}
                          >
                            <HeartPulse className="h-3 w-3" />
                            Atenção à saúde
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isPresent
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                    title={isPresent ? 'Desfazer presença' : 'Marcar presença'}
                  >
                    {isPresent ? (
                      isBusy ? (
                        <Undo2 className="h-4 w-4 animate-pulse" />
                      ) : (
                        <Check className="h-5 w-5" />
                      )
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingForce)}
        title="Registrar presença fora do dia da turma?"
        description={
          pendingForce && selectedClass && selectedDate
            ? `A turma "${selectedClass.name}" não acontece em ${WEEKDAY_LONG[weekdayOfISO(selectedDate)]}. Deseja registrar a presença de ${pendingForce.fullName} mesmo assim?`
            : ''
        }
        confirmLabel="Registrar mesmo assim"
        cancelLabel="Cancelar"
        loading={isForcing}
        onConfirm={handleConfirmForce}
        onCancel={() => setPendingForce(null)}
      />
    </Layout>
  );
}
