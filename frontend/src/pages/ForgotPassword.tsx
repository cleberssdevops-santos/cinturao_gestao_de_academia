import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, Mail, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/utils/api';

const forgotSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

interface ForgotPasswordResponse {
  message: string;
  devResetUrl?: string;
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotFormValues) => {
    try {
      const data = await apiRequest<ForgotPasswordResponse>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: values.email }),
        },
        false
      );
      setSent(true);
      setDevResetUrl(data.devResetUrl || null);
      toast.success('Instruções enviadas para o e-mail informado.');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível solicitar a redefinição.'
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-md">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-soft">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-kp-red/10 text-kp-red">
              {sent ? <MailCheck className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Recuperar senha
              </h1>
              <p className="text-xs text-slate-500">
                Informe seu e-mail para receber o link de redefinição.
              </p>
            </div>
          </div>

          {sent ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Se o e-mail estiver cadastrado, você receberá em instantes as instruções para
                criar uma nova senha.
              </p>
              {devResetUrl && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-semibold">Ambiente de desenvolvimento</p>
                  <p className="mt-1 break-all">
                    SMTP não configurado. Use o link:{' '}
                    <Link to={devResetUrl.replace(/^https?:\/\/[^/]+/, '')} className="font-semibold underline">
                      redefinir senha
                    </Link>
                  </p>
                </div>
              )}
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-semibold text-kp-red hover:text-kp-red-dark"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar para o login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@keybjj.com.br"
                    {...register('email')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1.5 text-xs font-medium text-kp-red">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-kp-red px-4 py-3 text-sm font-semibold text-white transition-all hover:bg-kp-red-dark focus:outline-none focus:ring-4 focus:ring-kp-red/20 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  'Enviar link de redefinição'
                )}
              </button>

              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar para o login
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
