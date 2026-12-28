import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, PauseCircle, UserCheck, Users, UserX } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import type { AthletesListResponse, AthletesSummary, Belt } from '@/types';
import { BELT_CONFIG, BELT_ORDER, ROLE_LABELS } from '@/utils/belt';

export function Dashboard() {
  const { user, tenant, role } = useAuth();
  const brandName =
    tenant?.branding?.brandName?.trim() || tenant?.name || 'KeyBJJ';
  const brandTagline =
    tenant?.branding?.brandTagline?.trim() || 'Gestão de academia';
  const [summary, setSummary] = useState<AthletesSummary>({
    total: 0,
    active: 0,
    inactive: 0,
    frozen: 0,
    byBelt: {},
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      try {
        const data = await apiRequest<AthletesListResponse>('/api/athletes?page=1&pageSize=1');
        if (active) setSummary(data.summary);
      } catch {
        // Keep zeroed state if DB not yet initialized
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, [tenant?.id]);

  const kpis = [
    {
      label: 'Total de Atletas',
      value: summary.total,
      icon: Users,
      accent: 'bg-kp-black text-white',
    },
    {
      label: 'Ativos',
      value: summary.active,
      icon: UserCheck,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Trancados',
      value: summary.frozen,
      icon: PauseCircle,
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Inativos',
      value: summary.inactive,
      icon: UserX,
      accent: 'bg-slate-100 text-slate-600',
    },
  ];

  const activeBelts = BELT_ORDER.filter((belt) => (summary.byBelt[belt] || 0) > 0);

  return (
    <Layout
      title="Dashboard"
      subtitle={`Unidade ativa: ${tenant?.name || '—'}`}
    >
      <div className="space-y-6">
        {!tenant?.branding?.logoData &&
          (role === 'SUPER_ADMIN' || role === 'TENANT_ADMIN') && (
            <div className="flex flex-col gap-3 rounded-2xl border border-kp-red/20 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Personalize a identidade visual desta unidade
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  O painel está usando o tema padrão. Envie uma logo para sugerir as cores da sua
                  marca.
                </p>
              </div>
              <Link
                to="/branding"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-kp-red px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark"
              >
                Configurar marca
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

        {/* Welcome Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-kp-sidebar p-6 text-white shadow-soft sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-kp-brand-on-sidebar opacity-25 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <img
                src={tenant?.branding?.logoData || '/logo-kp.jpg'}
                alt={`Logo ${brandName}`}
                className="h-16 w-16 rounded-full border-2 border-white/20 bg-white object-contain sm:h-20 sm:w-20"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-kp-brand-on-sidebar">
                  {brandName} · {brandTagline}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Olá, {user?.name}
                </h2>
                <p className="mt-1 text-sm text-neutral-300">
                  {tenant?.name} · {role ? ROLE_LABELS[role] : ''}
                </p>
                {tenant?.branding?.brandDescription?.trim() && (
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-neutral-300">
                    {tenant.branding.brandDescription}
                  </p>
                )}
              </div>
            </div>

            <Link
              to="/athletes"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-kp-red px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark"
            >
              Gerenciar atletas
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="absolute bottom-0 left-0 h-1.5 w-full kp-stripes" />
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
                  {loading ? '—' : item.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Belt Distribution */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Award className="h-5 w-5 text-kp-red" />
            <h3 className="text-base font-bold text-slate-900">
              Distribuição de atletas ativos por faixa
            </h3>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Carregando dados...</p>
          ) : activeBelts.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nenhum atleta ativo cadastrado nesta unidade ainda.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeBelts.map((belt: Belt) => {
                const count = summary.byBelt[belt] || 0;
                const percent =
                  summary.active > 0 ? Math.round((count / summary.active) * 100) : 0;
                const cfg = BELT_CONFIG[belt];
                return (
                  <div
                    key={belt}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-800">{cfg.label}</span>
                      <span className="font-bold text-slate-900">
                        {count} <span className="text-xs font-normal text-slate-500">({percent}%)</span>
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: belt === 'WHITE' ? '#94A3B8' : cfg.bar,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
