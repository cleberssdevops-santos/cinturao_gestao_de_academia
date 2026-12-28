import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, ChevronDown, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiRequest } from '@/utils/api';
import { clearLastBrand, getBrandThemeStyle, getLastBrand } from '@/utils/branding';
import type { PublicBranding } from '@/utils/branding';

const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido'),
  password: z.string().min(1, 'Informe sua senha'),
  tenantSlug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Identificador da unidade inválido')
    .optional()
    .or(z.literal('')),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface PublicUnit {
  name: string;
  slug: string;
}

export function Login() {
  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [lastBrand] = useState(getLastBrand);
  const initialSlug = searchParams.get('tenant') || lastBrand?.tenant.slug || '';
  const [publicBrand, setPublicBrand] = useState<PublicBranding | null>(
    lastBrand?.tenant.slug === initialSlug ? lastBrand : null
  );
  const [brandLookupError, setBrandLookupError] = useState('');
  const [isLookingUpBrand, setIsLookingUpBrand] = useState(false);
  const [units, setUnits] = useState<PublicUnit[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [unitsError, setUnitsError] = useState('');
  const [unitsReloadKey, setUnitsReloadKey] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      tenantSlug: initialSlug,
    },
  });
  const tenantSlug = watch('tenantSlug')?.trim() || '';

  useEffect(() => {
    let active = true;
    setUnitsLoading(true);
    setUnitsError('');

    apiRequest<{ units: PublicUnit[] }>('/api/tenants/public-units', {}, false)
      .then((data) => {
        if (active) setUnits(data.units);
      })
      .catch((error) => {
        if (active) {
          setUnitsError(
            error instanceof Error ? error.message : 'Não foi possível carregar as unidades.'
          );
        }
      })
      .finally(() => {
        if (active) setUnitsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [unitsReloadKey]);

  useEffect(() => {
    let active = true;
    setPublicBrand((current) => (current?.tenant.slug === tenantSlug ? current : null));
    setBrandLookupError('');

    if (!tenantSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tenantSlug)) {
      setIsLookingUpBrand(false);
      return () => {
        active = false;
      };
    }

    setIsLookingUpBrand(true);
    const timeout = window.setTimeout(async () => {
      try {
        const data = await apiRequest<PublicBranding>(
          `/api/tenants/public-branding/${encodeURIComponent(tenantSlug)}`,
          {},
          false
        );
        if (active) setPublicBrand(data);
      } catch (error) {
        if (!active) return;
        if (
          error instanceof ApiError &&
          error.statusCode === 404 &&
          getLastBrand()?.tenant.slug === tenantSlug
        ) {
          clearLastBrand();
          setPublicBrand(null);
          setValue('tenantSlug', '');
        } else {
          setBrandLookupError(
            error instanceof Error ? error.message : 'Não foi possível carregar a marca.'
          );
        }
      } finally {
        if (active) setIsLookingUpBrand(false);
      }
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [tenantSlug, setValue]);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const brandName =
    publicBrand?.branding.brandName?.trim() || publicBrand?.tenant.name || 'Profº Key Pessoa';
  const brandTagline =
    publicBrand?.branding.brandTagline?.trim() ||
    (publicBrand ? 'Gestão de academia' : 'Team Association');
  const brandDescription =
    publicBrand?.branding.brandDescription?.trim() ||
    'Controle completo de atletas, graduações de faixa, unidades e equipe técnica em um painel moderno e seguro.';
  const brandStyle = getBrandThemeStyle(
    publicBrand?.branding.primaryColor,
    publicBrand?.branding.sidebarColor
  );
  const logo = publicBrand?.branding.logoData || '/logo-kp.jpg';

  const onSubmit = async (values: LoginFormValues) => {
    try {
      await login(values.email, values.password, values.tenantSlug?.trim() || undefined);
      toast.success(`Bem-vindo ao painel ${brandName}!`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível realizar o login.'
      );
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12" style={brandStyle}>
      <div className="relative hidden flex-col justify-between overflow-hidden bg-kp-sidebar p-12 text-white lg:col-span-6 lg:flex xl:col-span-7">
        {/* Subtle radial glow */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-kp-brand-on-sidebar opacity-20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-2 w-full kp-stripes" />

        <div className="relative z-10 flex items-center gap-3">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-kp-brand-on-sidebar" />
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-neutral-300">
            Sistema de Gestão de Academia
          </span>
        </div>

        <div className="relative z-10 my-auto flex flex-col items-start gap-8">
          <div className="relative">
            <div className="absolute -inset-2 rounded-full bg-kp-brand-on-sidebar/25 blur-xl" />
            <img
              src={logo}
              alt={`Logo ${brandName}`}
              className="relative h-44 w-44 rounded-full border-4 border-white/15 bg-white object-contain shadow-2xl"
            />
          </div>

          <div className="max-w-lg">
            <h1 className="text-4xl font-extrabold tracking-tight text-white xl:text-5xl">
              {brandName}
              <span className="mt-1 block text-kp-brand-on-sidebar">{brandTagline}</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-neutral-300">
              {brandDescription}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-neutral-400">
          <span>© {new Date().getFullYear()} {brandName}</span>
          <span className="font-medium text-neutral-400">{brandTagline}</span>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex flex-col items-center justify-center bg-slate-50 px-6 py-12 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <img
              src={logo}
              alt={`Logo ${brandName}`}
              className="h-24 w-24 rounded-full border-2 border-slate-200 bg-white object-contain shadow-md"
            />
            <h1 className="mt-3 text-xl font-extrabold text-slate-900">
              {brandName}
            </h1>
            <p className="text-xs uppercase tracking-widest text-slate-500">
              {brandTagline}
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-soft">
            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Acessar painel
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Entre com suas credenciais para gerenciar a academia.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="tenantSlug"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Identificador da unidade <span className="font-normal normal-case">(opcional)</span>
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="tenantSlug"
                    autoComplete="organization"
                    disabled={unitsLoading}
                    {...register('tenantSlug')}
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 transition-all focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10 disabled:cursor-wait disabled:opacity-70"
                  >
                    <option value="">
                      {unitsLoading ? 'Carregando unidades...' : 'Selecione uma unidade (opcional)'}
                    </option>
                    {tenantSlug && !units.some((unit) => unit.slug === tenantSlug) && (
                      <option value={tenantSlug}>{tenantSlug}</option>
                    )}
                    {units.map((unit) => (
                      <option key={unit.slug} value={unit.slug}>
                        {unit.name} ({unit.slug})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  Selecione a unidade para carregar sua marca antes de entrar.
                  {isLookingUpBrand && ' Carregando identidade visual...'}
                </p>
                {unitsError && (
                  <p className="mt-1.5 text-xs font-medium text-kp-red">
                    {unitsError}{' '}
                    <button
                      type="button"
                      onClick={() => setUnitsReloadKey((key) => key + 1)}
                      className="font-semibold underline hover:text-kp-red-dark"
                    >
                      Tentar novamente
                    </button>
                  </p>
                )}
                {brandLookupError && (
                  <p className="mt-1.5 text-xs font-medium text-kp-red">{brandLookupError}</p>
                )}
                {errors.tenantSlug && (
                  <p className="mt-1.5 text-xs font-medium text-kp-red">
                    {errors.tenantSlug.message}
                  </p>
                )}
              </div>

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

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Senha
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-kp-red hover:text-kp-red-dark"
                  >
                    Esqueceu sua senha?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    {...register('password')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-11 text-sm text-slate-900 transition-all placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-700"
                    aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1.5 text-xs font-medium text-kp-red">
                    {errors.password.message}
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
                    Entrando...
                  </>
                ) : (
                  'Entrar no sistema'
                )}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Ambiente administrativo multi-unidade · {brandName}
          </p>
        </div>
      </div>
    </div>
  );
}
