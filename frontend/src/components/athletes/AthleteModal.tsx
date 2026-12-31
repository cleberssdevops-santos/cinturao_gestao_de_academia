import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Camera, Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/utils/api';
import type { Athlete, ClassGroup } from '@/types';
import {
  BELT_CONFIG,
  BELT_ORDER,
  formatDateInput,
  STATUS_CONFIG,
} from '@/utils/belt';
import { formatCpf, formatPhone, isValidCpf, isValidPhone } from '@/utils/masks';

const optionalCpfSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || isValidCpf(value), 'CPF inválido')
  .optional();
const optionalPhoneSchema = z
  .string()
  .trim()
  .refine((value) => value === '' || isValidPhone(value), 'Telefone inválido (DDD + número)')
  .optional();

const athleteFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe o nome completo'),
  nickname: z.string().trim().optional(),
  photoUrl: z.string().nullable().optional(),
  cpf: optionalCpfSchema,
  birthDate: z.string().optional(),
  gender: z.string().optional(),
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')),
  phone: optionalPhoneSchema,
  emergencyContactName: z.string().trim().optional(),
  emergencyContactPhone: optionalPhoneSchema,
  guardianName: z.string().trim().optional(),
  guardianPhone: optionalPhoneSchema,
  guardianEmail: z.string().trim().email('E-mail do responsável inválido').optional().or(z.literal('')),
  belt: z.enum([
    'WHITE',
    'GREY',
    'YELLOW',
    'ORANGE',
    'GREEN',
    'BLUE',
    'PURPLE',
    'BROWN',
    'BLACK',
  ]),
  stripes: z.coerce.number().int().min(0).max(4),
  weightCategory: z.string().optional(),
  enrollmentDate: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'FROZEN']),
  medicalClearance: z.boolean(),
  healthNotes: z.string().trim().optional(),
  technicalEvaluation: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (/^\d+$/.test(value) && Number(value) >= 0 && Number(value) <= 10),
      'Nota deve ser um número inteiro de 0 a 10'
    )
    .optional(),
  behaviorEvaluation: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (/^\d+$/.test(value) && Number(value) >= 0 && Number(value) <= 10),
      'Nota deve ser um número inteiro de 0 a 10'
    )
    .optional(),
  competitionResults: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  classGroupIds: z.array(z.string()),
});

export type AthleteFormValues = z.infer<typeof athleteFormSchema>;

interface AthleteModalProps {
  open: boolean;
  athlete: Athlete | null;
  onClose: () => void;
  onSubmit: (values: AthleteFormValues) => Promise<void>;
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

export function AthleteModal({ open, athlete, onClose, onSubmit }: AthleteModalProps) {
  const isEditing = Boolean(athlete);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AthleteFormValues>({
    resolver: zodResolver(athleteFormSchema),
    defaultValues: {
      fullName: '',
      nickname: '',
      photoUrl: null,
      cpf: '',
      birthDate: '',
      gender: '',
      email: '',
      phone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      guardianName: '',
      guardianPhone: '',
      guardianEmail: '',
      belt: 'WHITE',
      stripes: 0,
      weightCategory: '',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
      medicalClearance: false,
      healthNotes: '',
      technicalEvaluation: '',
      behaviorEvaluation: '',
      competitionResults: '',
      notes: '',
      classGroupIds: [],
    },
  });

  useEffect(() => {
    if (!open) return;
    setLoadingClasses(true);
    apiRequest<{ classes: ClassGroup[] }>('/api/classes')
      .then((data) => setClasses(data.classes))
      .catch(() => setClasses([]))
      .finally(() => setLoadingClasses(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (athlete) {
      reset({
        fullName: athlete.fullName,
        nickname: athlete.nickname || '',
        photoUrl: athlete.photoUrl || null,
        cpf: athlete.cpf || '',
        birthDate: formatDateInput(athlete.birthDate),
        gender: athlete.gender || '',
        email: athlete.email || '',
        phone: athlete.phone || '',
        emergencyContactName: athlete.emergencyContactName || '',
        emergencyContactPhone: athlete.emergencyContactPhone || '',
        guardianName: athlete.guardianName || '',
        guardianPhone: athlete.guardianPhone || '',
        guardianEmail: athlete.guardianEmail || '',
        belt: athlete.belt,
        stripes: athlete.stripes,
        weightCategory: athlete.weightCategory || '',
        enrollmentDate: formatDateInput(athlete.enrollmentDate),
        status: athlete.status,
        medicalClearance: athlete.medicalClearance,
        healthNotes: athlete.healthNotes || '',
        technicalEvaluation:
          athlete.technicalEvaluation !== null && athlete.technicalEvaluation !== undefined
            ? String(athlete.technicalEvaluation)
            : '',
        behaviorEvaluation:
          athlete.behaviorEvaluation !== null && athlete.behaviorEvaluation !== undefined
            ? String(athlete.behaviorEvaluation)
            : '',
        competitionResults: athlete.competitionResults || '',
        notes: athlete.notes || '',
        classGroupIds: athlete.classGroups?.map((c) => c.id) ?? [],
      });
    } else {
      reset({
        fullName: '',
        nickname: '',
        photoUrl: null,
        cpf: '',
        birthDate: '',
        gender: '',
        email: '',
        phone: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        guardianName: '',
        guardianPhone: '',
        guardianEmail: '',
        belt: 'WHITE',
        stripes: 0,
        weightCategory: '',
        enrollmentDate: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        medicalClearance: false,
        healthNotes: '',
        technicalEvaluation: '',
        behaviorEvaluation: '',
        competitionResults: '',
        notes: '',
        classGroupIds: [],
      });
    }
  }, [open, athlete, reset]);

  if (!open) return null;

  const currentPhotoUrl = watch('photoUrl');
  const currentName = watch('fullName');
  const selectedClassIds = watch('classGroupIds') || [];
  const visibleClasses = classes.filter(
    (c) => c.isActive || selectedClassIds.includes(c.id)
  );

  const toggleClass = (classGroupId: string) => {
    setValue(
      'classGroupIds',
      selectedClassIds.includes(classGroupId)
        ? selectedClassIds.filter((id) => id !== classGroupId)
        : [...selectedClassIds, classGroupId],
      { shouldDirty: true }
    );
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem válido (JPG, PNG ou WEBP).');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 400;
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width > height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          setValue('photoUrl', compressed, { shouldDirty: true });
        }
      };
      img.onerror = () => toast.error('Não foi possível processar a imagem.');
      img.src = String(reader.result);
    };
    reader.onerror = () => toast.error('Erro ao ler o arquivo selecionado.');
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={isSubmitting ? undefined : onClose}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
          <div>
            <h2 className="text-lg font-bold">
              {isEditing ? 'Editar atleta' : 'Cadastrar novo atleta'}
            </h2>
            <p className="text-xs text-neutral-400">
              Profº Key Pessoa — Team Association
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col overflow-hidden"
          noValidate
        >
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Foto do Atleta */}
            <section className="flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-kp-black text-lg font-bold text-white shadow-md">
                {currentPhotoUrl ? (
                  <img
                    src={currentPhotoUrl}
                    alt={currentName || 'Foto do atleta'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {(currentName || 'KP')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Foto do atleta</p>
                  <p className="text-xs text-slate-500">
                    JPG, PNG ou WEBP (até 5 MB). A imagem é otimizada e guardada no servidor da academia.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-kp-red hover:text-kp-red"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {currentPhotoUrl ? 'Trocar foto' : 'Enviar foto'}
                  </button>
                  {currentPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setValue('photoUrl', null, { shouldDirty: true })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-kp-red transition-colors hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Dados Pessoais */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Dados Pessoais
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="fullName">
                    Nome completo *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    placeholder="Ex.: Lucas Andrade Silva"
                    {...register('fullName')}
                    className={inputClass}
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="nickname">
                    Apelido / Nome de tatame
                  </label>
                  <input
                    id="nickname"
                    type="text"
                    placeholder="Ex.: Lucão"
                    {...register('nickname')}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="cpf">
                    CPF
                  </label>
                  <input
                    id="cpf"
                    type="text"
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    {...register('cpf')}
                    onChange={(e) =>
                      setValue('cpf', formatCpf(e.target.value), { shouldValidate: true })
                    }
                    className={inputClass}
                  />
                  {errors.cpf && (
                    <p className="mt-1 text-xs font-medium text-kp-red">{errors.cpf.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="birthDate">
                    Data de nascimento
                  </label>
                  <input
                    id="birthDate"
                    type="date"
                    {...register('birthDate')}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="gender">
                    Gênero
                  </label>
                  <select id="gender" {...register('gender')} className={inputClass}>
                    <option value="">Não informado</option>
                    <option value="Masculino">Masculino</option>
                    <option value="Feminino">Feminino</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Contato e Emergência */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Contato & Emergência
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="phone">
                    WhatsApp / Telefone
                  </label>
                  <input
                    id="phone"
                    type="text"
                    inputMode="tel"
                    placeholder="(85) 99999-9999"
                    {...register('phone')}
                    onChange={(e) =>
                      setValue('phone', formatPhone(e.target.value), { shouldValidate: true })
                    }
                    className={inputClass}
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs font-medium text-kp-red">{errors.phone.message}</p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="email">
                    E-mail
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="atleta@email.com"
                    {...register('email')}
                    className={inputClass}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="emergencyContactName">
                    Contato de emergência (nome)
                  </label>
                  <input
                    id="emergencyContactName"
                    type="text"
                    placeholder="Ex.: Mariana Silva"
                    {...register('emergencyContactName')}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="emergencyContactPhone">
                    Telefone de emergência
                  </label>
                  <input
                    id="emergencyContactPhone"
                    type="text"
                    inputMode="tel"
                    placeholder="(85) 99999-0000"
                    {...register('emergencyContactPhone')}
                    onChange={(e) =>
                      setValue('emergencyContactPhone', formatPhone(e.target.value), {
                        shouldValidate: true,
                      })
                    }
                    className={inputClass}
                  />
                  {errors.emergencyContactPhone && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.emergencyContactPhone.message}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Responsável Legal (menor de idade) */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Responsável Legal <span className="font-normal normal-case text-slate-400">(opcional · menor de idade)</span>
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="guardianName">
                    Nome do responsável
                  </label>
                  <input
                    id="guardianName"
                    type="text"
                    placeholder="Ex.: Roberto Martins"
                    {...register('guardianName')}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="guardianPhone">
                    Contato / WhatsApp do responsável
                  </label>
                  <input
                    id="guardianPhone"
                    type="text"
                    inputMode="tel"
                    placeholder="(85) 99999-0000"
                    {...register('guardianPhone')}
                    onChange={(e) =>
                      setValue('guardianPhone', formatPhone(e.target.value), {
                        shouldValidate: true,
                      })
                    }
                    className={inputClass}
                  />
                  {errors.guardianPhone && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.guardianPhone.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="guardianEmail">
                    E-mail do responsável
                  </label>
                  <input
                    id="guardianEmail"
                    type="email"
                    placeholder="responsavel@email.com"
                    {...register('guardianEmail')}
                    className={inputClass}
                  />
                  {errors.guardianEmail && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.guardianEmail.message}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Graduação Jiu-Jitsu */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Graduação Jiu-Jitsu
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className={labelClass} htmlFor="belt">
                    Faixa
                  </label>
                  <select id="belt" {...register('belt')} className={inputClass}>
                    {BELT_ORDER.map((belt) => (
                      <option key={belt} value={belt}>
                        {BELT_CONFIG[belt].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="stripes">
                    Graus (0–4)
                  </label>
                  <select id="stripes" {...register('stripes')} className={inputClass}>
                    {[0, 1, 2, 3, 4].map((num) => (
                      <option key={num} value={num}>
                        {num === 0 ? 'Sem grau' : `${num}º grau`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass} htmlFor="enrollmentDate">
                    Data de matrícula
                  </label>
                  <input
                    id="enrollmentDate"
                    type="date"
                    {...register('enrollmentDate')}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Turmas */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Turmas{' '}
                <span className="font-normal normal-case text-slate-400">
                  (opcional · pode estar em mais de uma)
                </span>
              </h3>
              {loadingClasses ? (
                <p className="text-xs text-slate-500">Carregando turmas...</p>
              ) : visibleClasses.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  Nenhuma turma ativa cadastrada. Cadastre turmas na tela{' '}
                  <strong>Turmas</strong> para vincular o atleta.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {visibleClasses.map((cls) => {
                    const checked = selectedClassIds.includes(cls.id);
                    return (
                      <label
                        key={cls.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                          checked
                            ? 'border-kp-red/40 bg-red-50/60'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClass(cls.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-800">
                            {cls.name}
                            {!cls.isActive && (
                              <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                                (inativa)
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[11px] text-slate-500">
                            {cls.daysOfWeek} · {cls.startTime}–{cls.endTime}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Saúde e Lesões */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Saúde e Lesões{' '}
                <span className="font-normal normal-case text-slate-400">
                  (visível apenas para gestores e administradores)
                </span>
              </h3>
              <div className="grid gap-4">
                <div>
                  <label className={labelClass} htmlFor="healthNotes">
                    Restrições de saúde, lesões e observações médicas
                  </label>
                  <textarea
                    id="healthNotes"
                    rows={3}
                    placeholder="Ex.: Lesão no ombro direito (evitar pegada alta), asma, alergia a ibuprofeno..."
                    {...register('healthNotes')}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Quando preenchido, o sistema exibe um aviso no check-in e na ficha do atleta.
                  </p>
                </div>
              </div>
            </section>

            {/* Avaliação e competição (critérios de graduação) */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Avaliação & Competição
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="technicalEvaluation">
                    Avaliação técnica (0 a 10)
                  </label>
                  <input
                    id="technicalEvaluation"
                    type="number"
                    min={0}
                    max={10}
                    step={1}
                    placeholder="Ex.: 8"
                    {...register('technicalEvaluation')}
                    className={inputClass}
                  />
                  {errors.technicalEvaluation && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.technicalEvaluation.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass} htmlFor="behaviorEvaluation">
                    Comportamento (0 a 10)
                  </label>
                  <input
                    id="behaviorEvaluation"
                    type="number"
                    min={0}
                    max={10}
                    step={1}
                    placeholder="Ex.: 9"
                    {...register('behaviorEvaluation')}
                    className={inputClass}
                  />
                  {errors.behaviorEvaluation && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.behaviorEvaluation.message}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="competitionResults">
                    Resultados em competição
                  </label>
                  <textarea
                    id="competitionResults"
                    rows={2}
                    placeholder="Ex.: 1º lugar no Open Kids 2026 (faixa cinza), 2º lugar no Estadual..."
                    {...register('competitionResults')}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Usado como critério de graduação quando a regra da faixa exigir competição.
                  </p>
                </div>
              </div>
            </section>

            {/* Status e Observações */}
            <section>
              <h3 className="mb-3 border-b border-slate-100 pb-1.5 text-xs font-bold uppercase tracking-wider text-kp-red">
                Status & Observações
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="status">
                    Status do atleta
                  </label>
                  <select id="status" {...register('status')} className={inputClass}>
                    {(['ACTIVE', 'FROZEN', 'INACTIVE'] as const).map((status) => (
                      <option key={status} value={status}>
                        {STATUS_CONFIG[status].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1.5">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      {...register('medicalClearance')}
                      className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                    />
                    Atestado médico em dia
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="notes">
                    Observações
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    placeholder="Restrições físicas, objetivo de campeonato, observações gerais..."
                    {...register('notes')}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? 'Salvar alterações' : 'Cadastrar atleta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
