import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/utils/api';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe sua senha atual'),
    newPassword: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres'),
    confirmPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'A nova senha deve ser diferente da senha atual',
    path: ['newPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

export function ChangePasswordModal({ open, onClose, onSuccess }: ChangePasswordModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  if (!open) return null;

  const close = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  const onSubmit = async (values: ChangePasswordValues) => {
    setIsSubmitting(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      toast.success('Senha alterada com sucesso. Faça login novamente.');
      reset();
      await onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao alterar senha.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={close}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={close}
          disabled={isSubmitting}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <KeyRound className="h-5 w-5" />
          </div>
          <div className="pr-4">
            <h3 className="text-base font-semibold text-slate-900">Alterar senha</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Ao alterar a senha, todas as suas sessões ativas serão encerradas.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5">
          <div>
            <label className={labelClass} htmlFor="currentPassword">
              Senha atual
            </label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              {...register('currentPassword')}
              className={inputClass}
            />
            {errors.currentPassword && (
              <p className="mt-1 text-xs font-medium text-kp-red">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass} htmlFor="newPassword">
              Nova senha
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              {...register('newPassword')}
              className={inputClass}
            />
            {errors.newPassword && (
              <p className="mt-1 text-xs font-medium text-kp-red">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <div>
            <label className={labelClass} htmlFor="confirmPassword">
              Confirmar nova senha
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              className={inputClass}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs font-medium text-kp-red">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={close}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-kp-black px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Alterar senha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
