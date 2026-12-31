import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Clock,
  Loader2,
  MapPin,
  User,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { ClassStudentsModal } from '@/components/classes/ClassStudentsModal';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import {
  WEEKDAY_DISPLAY_ORDER,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  formatMinutes,
  parseTimeToMinutes,
  timeRangesOverlap,
} from '@/utils/weekdays';
import type { ClassGroup } from '@/types';

interface ScheduleConflict {
  classId: string;
  withName: string;
  reason: 'professor' | 'espaco';
}

function findConflicts(classes: ClassGroup[]): Map<string, ScheduleConflict[]> {
  const map = new Map<string, ScheduleConflict[]>();
  const active = classes.filter((c) => c.isActive);
  const add = (classId: string, conflict: ScheduleConflict) => {
    const list = map.get(classId) || [];
    list.push(conflict);
    map.set(classId, list);
  };

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      const shareDay = (a.weekDays || []).some((d) => (b.weekDays || []).includes(d));
      if (!shareDay) continue;
      if (!timeRangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;

      const sameInstructor =
        Boolean(a.instructorName?.trim()) &&
        a.instructorName?.trim().toLowerCase() === b.instructorName?.trim().toLowerCase();
      const sameRoom =
        Boolean(a.room?.trim()) &&
        a.room?.trim().toLowerCase() === b.room?.trim().toLowerCase();

      if (sameInstructor) {
        add(a.id, { classId: b.id, withName: b.name, reason: 'professor' });
        add(b.id, { classId: a.id, withName: a.name, reason: 'professor' });
      }
      if (sameRoom) {
        add(a.id, { classId: b.id, withName: b.name, reason: 'espaco' });
        add(b.id, { classId: a.id, withName: a.name, reason: 'espaco' });
      }
    }
  }
  return map;
}

export function Schedule() {
  const { hasRole, availableTenants, tenant, switchTenant } = useAuth();
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassGroup | null>(null);
  const [switchingTenant, setSwitchingTenant] = useState(false);

  const canManage = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ classes: ClassGroup[] }>('/api/classes');
      setClasses(data.classes);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar turmas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const instructors = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => {
      if (c.instructorName?.trim()) set.add(c.instructorName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [classes]);

  const filteredClasses = useMemo(() => {
    return classes.filter((c) => {
      if (!showInactive && !c.isActive) return false;
      if (instructorFilter !== 'all') {
        if ((c.instructorName || '').trim() !== instructorFilter) return false;
      }
      return true;
    });
  }, [classes, instructorFilter, showInactive]);

  const conflicts = useMemo(() => findConflicts(filteredClasses), [filteredClasses]);

  const { minMinutes, maxMinutes } = useMemo(() => {
    if (filteredClasses.length === 0) {
      return { minMinutes: 6 * 60, maxMinutes: 22 * 60 };
    }
    let min = 24 * 60;
    let max = 0;
    filteredClasses.forEach((c) => {
      min = Math.min(min, parseTimeToMinutes(c.startTime));
      max = Math.max(max, parseTimeToMinutes(c.endTime));
    });
    const startHour = Math.floor(min / 60);
    const endHour = Math.ceil(max / 60);
    return {
      minMinutes: startHour * 60,
      maxMinutes: Math.max(endHour * 60, startHour * 60 + 60),
    };
  }, [filteredClasses]);

  const pxPerMinute = 1;
  const gridHeight = (maxMinutes - minMinutes) * pxPerMinute;
  const hours = useMemo(() => {
    const list: number[] = [];
    for (let m = minMinutes; m <= maxMinutes; m += 60) list.push(m);
    return list;
  }, [minMinutes, maxMinutes]);

  const classesByDay = useMemo(() => {
    const map = new Map<number, ClassGroup[]>();
    WEEKDAY_DISPLAY_ORDER.forEach((day) => {
      const list = filteredClasses
        .filter((c) => (c.weekDays || []).includes(day))
        .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
      map.set(day, list);
    });
    return map;
  }, [filteredClasses]);

  const conflictCount = useMemo(() => {
    const ids = new Set<string>();
    conflicts.forEach((list, id) => {
      if (list.length > 0) ids.add(id);
    });
    return ids.size;
  }, [conflicts]);

  const handleSwitchTenant = async (tenantId: string) => {
    if (!tenantId || tenantId === tenant?.id) return;
    setSwitchingTenant(true);
    try {
      await switchTenant(tenantId);
      await loadClasses();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao trocar de unidade.');
    } finally {
      setSwitchingTenant(false);
    }
  };

  const renderClassCard = (cls: ClassGroup, compact = false) => {
    const clsConflicts = conflicts.get(cls.id) || [];
    const hasConflict = clsConflicts.length > 0;
    const conflictText = clsConflicts
      .map(
        (c) =>
          `${c.reason === 'professor' ? 'Professor' : 'Espaço'} em conflito com "${c.withName}"`
      )
      .join(' · ');

    if (compact) {
      return (
        <button
          key={cls.id}
          type="button"
          onClick={() => setSelectedClass(cls)}
          className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
            hasConflict
              ? 'border-red-300 bg-red-50 hover:bg-red-100'
              : 'border-slate-200 bg-white hover:border-kp-red/40 hover:bg-slate-50'
          } ${!cls.isActive ? 'opacity-60' : ''}`}
        >
          <p className="text-xs font-bold text-slate-900">
            {cls.startTime}–{cls.endTime}
          </p>
          <p className="truncate text-sm font-semibold text-slate-800">{cls.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
            {cls.instructorName && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                {cls.instructorName}
              </span>
            )}
            {cls.room && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {cls.room}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {cls.studentsCount}
            </span>
          </p>
          {hasConflict && (
            <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-red-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {conflictText}
            </p>
          )}
        </button>
      );
    }

    const start = parseTimeToMinutes(cls.startTime);
    const end = parseTimeToMinutes(cls.endTime);
    const top = (start - minMinutes) * pxPerMinute;
    const height = Math.max(42, (end - start) * pxPerMinute - 4);

    return (
      <button
        key={cls.id}
        type="button"
        onClick={() => setSelectedClass(cls)}
        style={{ top, height }}
        title={`${cls.name} · ${cls.startTime}–${cls.endTime}${
          cls.instructorName ? ` · ${cls.instructorName}` : ''
        }${cls.room ? ` · ${cls.room}` : ''}${hasConflict ? ` · ${conflictText}` : ''}`}
        className={`absolute inset-x-1 overflow-hidden rounded-xl border px-2 py-1.5 text-left shadow-sm transition-all hover:z-10 hover:shadow-md ${
          hasConflict
            ? 'border-red-300 bg-red-50 ring-2 ring-red-200 hover:bg-red-100'
            : 'border-slate-200 bg-white hover:border-kp-red/50'
        } ${!cls.isActive ? 'opacity-60' : ''}`}
      >
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
          <Clock className="h-3 w-3" />
          {cls.startTime}–{cls.endTime}
          {hasConflict && <AlertTriangle className="ml-auto h-3 w-3 text-red-600" />}
        </p>
        <p className="truncate text-xs font-bold text-slate-900">{cls.name}</p>
        {height >= 58 && cls.instructorName && (
          <p className="truncate text-[11px] text-slate-600">{cls.instructorName}</p>
        )}
        {height >= 74 && (
          <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
            {cls.room && (
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="h-3 w-3 shrink-0" />
                {cls.room}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {cls.studentsCount}
            </span>
          </p>
        )}
      </button>
    );
  };

  return (
    <Layout
      title="Grade semanal"
      subtitle="Turmas posicionadas por dia e horário, com destaque de conflitos"
    >
      <div className="space-y-4">
        {/* Filtros */}
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {availableTenants.length > 1 && (
            <div className="min-w-[180px]">
              <label
                htmlFor="schedule-tenant"
                className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700"
              >
                <Building2 className="h-3.5 w-3.5" />
                Unidade
              </label>
              <select
                id="schedule-tenant"
                value={tenant?.id || ''}
                disabled={switchingTenant}
                onChange={(e) => handleSwitchTenant(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
              >
                {availableTenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="min-w-[180px]">
            <label
              htmlFor="schedule-instructor"
              className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700"
            >
              <User className="h-3.5 w-3.5" />
              Professor
            </label>
            <select
              id="schedule-instructor"
              value={instructorFilter}
              onChange={(e) => setInstructorFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
            >
              <option value="all">Todos os professores</option>
              {instructors.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
            />
            Mostrar turmas inativas
          </label>

          <div className="ml-auto flex items-center gap-2 text-xs">
            {conflictCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 font-semibold text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {conflictCount} turma(s) em conflito
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
                <CalendarDays className="h-3.5 w-3.5" />
                Sem conflitos de horário
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando grade...
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            Nenhuma turma encontrada para os filtros selecionados.
          </div>
        ) : (
          <>
            {/* Grade por horário (telas médias/grandes) */}
            <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:block">
              <div className="min-w-[860px]">
                <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1">
                  <div />
                  {WEEKDAY_DISPLAY_ORDER.map((day) => (
                    <div
                      key={day}
                      className="rounded-lg bg-slate-100 py-2 text-center text-xs font-bold uppercase tracking-wide text-slate-600"
                    >
                      {WEEKDAY_LONG[day]}
                    </div>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] gap-1">
                  <div className="relative" style={{ height: gridHeight }}>
                    {hours.map((m) => (
                      <span
                        key={m}
                        className="absolute right-2 -translate-y-1/2 text-[11px] font-medium text-slate-400"
                        style={{ top: (m - minMinutes) * pxPerMinute }}
                      >
                        {formatMinutes(m)}
                      </span>
                    ))}
                  </div>
                  {WEEKDAY_DISPLAY_ORDER.map((day) => (
                    <div
                      key={day}
                      className="relative rounded-lg border border-slate-100 bg-slate-50/60"
                      style={{ height: gridHeight }}
                    >
                      {hours.map((m) => (
                        <div
                          key={m}
                          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-200/70"
                          style={{ top: (m - minMinutes) * pxPerMinute }}
                        />
                      ))}
                      {(classesByDay.get(day) || []).map((cls) => renderClassCard(cls))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Lista por dia (telas pequenas) */}
            <div className="space-y-3 md:hidden">
              {WEEKDAY_DISPLAY_ORDER.map((day) => {
                const list = classesByDay.get(day) || [];
                return (
                  <div
                    key={day}
                    className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                      {WEEKDAY_LONG[day]}
                    </p>
                    {list.length === 0 ? (
                      <p className="text-xs text-slate-400">Sem turmas neste dia.</p>
                    ) : (
                      <div className="space-y-2">{list.map((cls) => renderClassCard(cls, true))}</div>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-slate-400">
              Clique em uma turma para ver e gerenciar os alunos vinculados. Dias:{' '}
              {WEEKDAY_DISPLAY_ORDER.map((d) => WEEKDAY_SHORT[d]).join(', ')}.
            </p>
          </>
        )}
      </div>

      <ClassStudentsModal
        classGroup={selectedClass}
        canManage={canManage}
        onClose={() => setSelectedClass(null)}
        onChanged={loadClasses}
      />
    </Layout>
  );
}
