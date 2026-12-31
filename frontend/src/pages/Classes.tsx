import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CalendarClock,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { ClassStudentsModal } from '@/components/classes/ClassStudentsModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import { WEEKDAY_DISPLAY_ORDER, WEEKDAY_SHORT } from '@/utils/weekdays';
import type { ClassGroup } from '@/types';

const classSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome da turma'),
  instructorName: z.string().trim().optional(),
  weekDays: z.array(z.number()).min(1, 'Selecione pelo menos um dia da semana'),
  room: z.string().trim().optional(),
  capacity: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 500),
      'Vagas deve ser um número de 1 a 500'
    )
    .optional(),
  startTime: z.string().trim().min(4, 'Informe o início'),
  endTime: z.string().trim().min(4, 'Informe o término'),
  isActive: z.boolean(),
});

type ClassFormValues = z.infer<typeof classSchema>;

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

export function Classes() {
  const { tenant, hasRole } = useAuth();
  const canManage = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);
  const canDelete = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN']);

  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassGroup | null>(null);
  const [deleting, setDeleting] = useState<ClassGroup | null>(null);
  const [viewingStudents, setViewingStudents] = useState<ClassGroup | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: '',
      instructorName: '',
      weekDays: [1, 3, 5],
      room: '',
      capacity: '',
      startTime: '19:00',
      endTime: '20:30',
      isActive: true,
    },
  });

  const selectedWeekDays = watch('weekDays') || [];

  const toggleWeekDay = (day: number) => {
    const current = selectedWeekDays;
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day];
    setValue('weekDays', next, { shouldValidate: true, shouldDirty: true });
  };

  const loadClasses = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest<{ classes: ClassGroup[] }>('/api/classes');
      setClasses(data.classes);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar turmas.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses, tenant?.id]);

  const handleOpenCreate = () => {
    setEditing(null);
    reset({
      name: '',
      instructorName: '',
      weekDays: [1, 3, 5],
      room: '',
      capacity: '',
      startTime: '19:00',
      endTime: '20:30',
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (cls: ClassGroup) => {
    setEditing(cls);
    reset({
      name: cls.name,
      instructorName: cls.instructorName || '',
      weekDays: cls.weekDays?.length ? cls.weekDays : [],
      room: cls.room || '',
      capacity: cls.capacity !== null && cls.capacity !== undefined ? String(cls.capacity) : '',
      startTime: cls.startTime,
      endTime: cls.endTime,
      isActive: cls.isActive,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: ClassFormValues) => {
    const payload = {
      ...values,
      capacity: values.capacity ? Number(values.capacity) : null,
    };
    try {
      if (editing) {
        await apiRequest(`/api/classes/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Turma atualizada com sucesso.');
      } else {
        await apiRequest('/api/classes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Turma criada com sucesso.');
      }
      setModalOpen(false);
      await loadClasses();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao salvar turma.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/classes/${deleting.id}`, { method: 'DELETE' });
      toast.success(`Turma "${deleting.name}" removida.`);
      setDeleting(null);
      await loadClasses();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao excluir turma.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Layout
      title="Turmas"
      subtitle={`Grade de horários e aulas · ${tenant?.name || ''}`}
    >
      <div className="space-y-5">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Organize turmas (Kids, Fundamentos, Avançado, No-Gi) para o check-in diário.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-kp-red/25 transition-colors hover:bg-kp-red-dark"
            >
              <Plus className="h-4 w-4" />
              Nova turma
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Carregando turmas...</p>
        ) : classes.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <CalendarClock className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="font-semibold text-slate-700">Nenhuma turma cadastrada</p>
            <p className="mt-1 text-xs text-slate-500">
              Crie a primeira turma para começar a registrar presenças.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-kp-black text-white">
                      <CalendarClock className="h-5 w-5" />
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        cls.isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cls.isActive ? 'Ativa' : 'Inativa'}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-slate-900">{cls.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {cls.instructorName || 'Professor não definido'}
                  </p>

                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <p className="flex items-center gap-2 font-medium text-slate-700">
                      <Clock className="h-3.5 w-3.5 text-kp-red" />
                      {cls.daysOfWeek} · {cls.startTime}–{cls.endTime}
                    </p>
                    {cls.room && (
                      <p className="flex items-center gap-2 text-slate-500">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                        Espaço: {cls.room}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewingStudents(cls)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-kp-red"
                      title="Ver e gerenciar alunos da turma"
                    >
                      <span className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 text-kp-red" />
                        {cls.studentsCount} aluno(s) na turma
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">Ver alunos</span>
                    </button>
                    {cls.capacity !== null && cls.capacity !== undefined && (
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span
                            className={
                              cls.studentsCount >= cls.capacity ? 'text-kp-red' : 'text-slate-600'
                            }
                          >
                            {cls.studentsCount}/{cls.capacity} vagas
                          </span>
                          <span className="text-slate-400">
                            {cls.studentsCount >= cls.capacity
                              ? 'Turma cheia'
                              : `${Math.max(0, cls.capacity - cls.studentsCount)} vaga(s) livre(s)`}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              cls.studentsCount >= cls.capacity ? 'bg-kp-red' : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round((cls.studentsCount / cls.capacity) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                    {cls.waitlistCount > 0 && (
                      <p className="flex items-center gap-2 text-[11px] font-medium text-amber-700">
                        <Users className="h-3.5 w-3.5" />
                        {cls.waitlistCount} na lista de espera
                        {cls.waitlistNotifiedCount > 0 && ` · ${cls.waitlistNotifiedCount} avisado(s)`}
                      </p>
                    )}
                    <p className="flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                      {cls.attendancesCount} presença(s) registrada(s)
                    </p>
                  </div>
                </div>

                {(canManage || canDelete) && (
                  <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls)}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        title="Editar turma"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleting(cls)}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-kp-red"
                        title="Excluir turma"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={isSubmitting ? undefined : () => setModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">
                  {editing ? 'Editar turma' : 'Nova turma'}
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

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-6 py-5" noValidate>
              <div>
                <label className={labelClass} htmlFor="className">
                  Nome da turma *
                </label>
                <input
                  id="className"
                  type="text"
                  placeholder="Ex.: Fundamentos, Kids, No-Gi"
                  {...register('name')}
                  className={inputClass}
                />
                {errors.name && (
                  <p className="mt-1 text-xs font-medium text-kp-red">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="instructorName">
                  Professor / Instrutor
                </label>
                <input
                  id="instructorName"
                  type="text"
                  placeholder="Ex.: Profº Key Pessoa"
                  {...register('instructorName')}
                  className={inputClass}
                />
              </div>

              <div>
                <span className={labelClass}>Dias da semana *</span>
                <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias da semana">
                  {WEEKDAY_DISPLAY_ORDER.map((day) => {
                    const active = selectedWeekDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleWeekDay(day)}
                        aria-pressed={active}
                        className={`rounded-xl border px-1 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-kp-red bg-kp-red text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-kp-red/40 hover:bg-white'
                        }`}
                      >
                        {WEEKDAY_SHORT[day]}
                      </button>
                    );
                  })}
                </div>
                {errors.weekDays && (
                  <p className="mt-1 text-xs font-medium text-kp-red">
                    {errors.weekDays.message}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="room">
                  Espaço / Tatame (opcional)
                </label>
                <input
                  id="room"
                  type="text"
                  placeholder="Ex.: Tatame 1, Sala Kids"
                  {...register('room')}
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Usado para destacar conflitos de horário na grade semanal.
                </p>
              </div>

              <div>
                <label className={labelClass} htmlFor="capacity">
                  Vagas na turma (opcional)
                </label>
                <input
                  id="capacity"
                  type="number"
                  min={1}
                  max={500}
                  step={1}
                  placeholder="Ex.: 20 (deixe vazio para ilimitado)"
                  {...register('capacity')}
                  className={inputClass}
                />
                {errors.capacity && (
                  <p className="mt-1 text-xs font-medium text-kp-red">{errors.capacity.message}</p>
                )}
                <p className="mt-1 text-[11px] text-slate-400">
                  Com vagas definidas, a turma bloqueia novos vínculos acima do limite e oferece a
                  lista de espera.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor="startTime">
                    Início *
                  </label>
                  <input id="startTime" type="time" {...register('startTime')} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="endTime">
                    Término *
                  </label>
                  <input id="endTime" type="time" {...register('endTime')} className={inputClass} />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  {...register('isActive')}
                  className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                />
                Turma ativa
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Salvar alterações' : 'Criar turma'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ClassStudentsModal
        classGroup={viewingStudents}
        canManage={canManage}
        onClose={() => setViewingStudents(null)}
        onChanged={() => loadClasses(true)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Excluir turma?"
        description={`Tem certeza que deseja excluir a turma "${deleting?.name}"? O histórico de presenças será preservado.`}
        confirmLabel="Excluir turma"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Layout>
  );
}
