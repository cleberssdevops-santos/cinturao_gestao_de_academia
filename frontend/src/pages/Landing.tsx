import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarClock,
  Check,
  CheckSquare,
  LayoutDashboard,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

const INK = '#111110';
const INK_SOFT = '#1C1B19';
const PAPER = '#F4F1E8';

const LANDING_THEME = {
  '--kp-brand-rgb': '185 28 28',
  '--kp-brand-dark-rgb': '153 27 27',
  '--kp-sidebar-rgb': '17 17 16',
  '--kp-brand-on-sidebar-rgb': '242 193 120',
} as CSSProperties;

const BELT_COLORS: Record<string, string> = {
  Branca: '#F7F5EE',
  Azul: '#1D4ED8',
  Roxa: '#6D28D9',
  Marrom: '#7C3A12',
  Preta: '#111110',
};

const NAV_LINKS = [
  { href: '#recursos', label: 'Recursos' },
  { href: '#painel', label: 'Por dentro' },
  { href: '#planos', label: 'Planos' },
  { href: '#duvidas', label: 'Dúvidas' },
];

const HERO_ROWS = [
  { name: 'Marina Alves', group: 'Turma A · Manhã', belt: 'Azul', degrees: 2, classes: 28, goal: 30 },
  { name: 'Diego Martins', group: 'Turma B · Noite', belt: 'Roxa', degrees: 1, classes: 26, goal: 30 },
  { name: 'Lucas Prado', group: 'Turma A · Manhã', belt: 'Branca', degrees: 4, classes: 30, goal: 30 },
];

const FEATURES = [
  {
    number: '01',
    title: 'Alunos e ficha completa',
    description:
      'Ficha com foto, contato, responsável, turmas e histórico. Busca, filtros por turma e situação, e importação da sua lista em planilha.',
    points: [
      'Importar alunos por planilha, com prévia',
      'Arquivar sem perder histórico e restaurar',
      'Alerta de cadastro duplicado e mesclagem',
    ],
  },
  {
    number: '02',
    title: 'Turmas, chamada e check-in',
    description:
      'Grade de turmas com dias, horário e professor. A chamada é feita por turma e data, e o check-in avisa quando o aluno tem alguma restrição de saúde.',
    points: [
      'Turmas ativas e inativas',
      'Presença por aula e data, com desfazer',
      'Cartão do aluno com QR Code',
    ],
  },
  {
    number: '03',
    title: 'Graduação com critério',
    description:
      'A academia define a meta de aulas por faixa e grau. O sistema conta as presenças desde a última graduação e mostra quem está pronto para a próxima.',
    points: [
      'Elegibilidade por contagem de aulas',
      'Histórico de faixas, graus e responsável',
      'Mudança de faixa com data registrada',
    ],
  },
  {
    number: '04',
    title: 'Documentos, atestado e saúde',
    description:
      'Atestado médico com data de validade, documentos anexados e observações de saúde e lesões. Quando o atestado vence, a ficha e a chamada mostram o alerta.',
    points: [
      'Atestado médico com vencimento',
      'Documentos anexados na ficha do aluno',
      'Aviso de saúde no check-in',
    ],
  },
  {
    number: '05',
    title: 'Identidade da sua academia',
    description:
      'Logo, nome, slogan, descrição e cores próprias por unidade. O login e o painel vestem a marca da academia, não a nossa.',
    points: ['Logo e cores por unidade', 'Contraste ajustado automaticamente', 'Marca pública no login por link'],
  },
  {
    number: '06',
    title: 'Unidades, acesso e rastro',
    description:
      'Matriz e filiais na mesma conta, com dados separados por unidade. Papéis de admin, gestor e usuário, sessões revogáveis e auditoria das ações sensíveis.',
    points: ['Troca de unidade no cabeçalho', 'Permissões por papel', 'Registro de auditoria'],
  },
];

const PLANS = [
  {
    id: 'essencial',
    name: 'Essencial',
    tagline: 'Para a academia que está saindo das planilhas.',
    monthly: 79,
    annual: 790,
    features: [
      'Até 80 alunos ativos',
      '1 unidade',
      'Alunos, turmas e presença',
      'Graduação por contagem de aulas',
      'Identidade visual da academia',
      'Até 3 usuários',
    ],
  },
  {
    id: 'equipe',
    name: 'Equipe',
    tagline: 'Para academias com equipe e mais de uma unidade.',
    monthly: 149,
    annual: 1490,
    featured: true,
    features: [
      'Alunos ilimitados',
      'Até 3 unidades',
      'Tudo do Essencial',
      'Usuários e papéis ilimitados',
      'Troca de unidade no painel',
      'Auditoria de ações sensíveis',
    ],
  },
  {
    id: 'rede',
    name: 'Rede',
    tagline: 'Para redes e franquias em expansão.',
    monthly: 249,
    annual: 2490,
    features: [
      'Unidades ilimitadas',
      'Tudo do Equipe',
      'Visão consolidada da rede',
      'Onboarding assistido',
      'Suporte prioritário',
    ],
  },
];

const FAQ_ITEMS = [
  {
    question: 'Preciso instalar algum programa?',
    answer:
      'Não. O Cinturão roda no navegador, em computador, tablet ou celular. Basta internet e um login.',
  },
  {
    question: 'Consigo usar a marca da minha academia?',
    answer:
      'Sim. Cada unidade pode ter logo, nome, slogan, descrição e cores próprias. O login e o painel passam a usar a identidade da sua academia, e o contraste é ajustado automaticamente para manter a leitura.',
  },
  {
    question: 'Como o sistema calcula quem está pronto para a próxima faixa?',
    answer:
      'A academia define a meta de aulas por faixa e grau. O painel conta as presenças desde a última graduação e mostra quem já bateu a meta, com o histórico de faixas, graus e responsável por cada mudança.',
  },
  {
    question: 'Dá para guardar atestado médico e documentos?',
    answer:
      'Sim. Cada aluno tem uma ficha com foto, documentos anexados e atestado médico com data de validade. Quando o atestado vence, a ficha e a chamada mostram o alerta, e o check-in avisa quando há alguma restrição de saúde.',
  },
  {
    question: 'Dá para gerenciar mais de uma unidade?',
    answer:
      'Sim. Matriz e filiais ficam na mesma conta, com dados separados por unidade. Quem tem acesso a mais de uma troca de unidade sem sair do painel.',
  },
  {
    question: 'Quem pode ver e alterar cada coisa?',
    answer:
      'O acesso é por papel: super admin, admin da unidade, gestor e usuário. A presença e as ações sensíveis respeitam essas permissões e ficam registradas na auditoria.',
  },
  {
    question: 'Já tenho minha lista de alunos em planilha. E agora?',
    answer:
      'Baixe o modelo na tela de alunos, preencha e importe. O sistema mostra uma prévia antes de confirmar, aponta as linhas com problema e avisa quando já existe um aluno com o mesmo nome ou contato.',
  },
  {
    question: 'Meus dados ficam seguros?',
    answer:
      'As senhas são guardadas com hash Argon2, as sessões usam refresh token revogável, o login tem limite de tentativas e as ações sensíveis entram na trilha de auditoria.',
  },
];

const GROUP_DISTRIBUTION = [
  { label: 'Turma A', count: 32, color: '#1F6F54' },
  { label: 'Turma B', count: 28, color: '#2E8B6B' },
  { label: 'Turma C', count: 24, color: '#4FA588' },
  { label: 'Turma D', count: 18, color: '#7FBFA8' },
  { label: 'Turma E', count: 14, color: '#A9D6C6' },
  { label: 'Turma F', count: 12, color: '#CFE8DE' },
];
const TOTAL_STUDENTS = 128;

const currency = new Intl.NumberFormat('pt-BR');

function BrandMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label="Cinturão">
      <rect width="40" height="40" rx="11" fill="#B91C1C" />
      <rect x="4" y="16.5" width="32" height="7" fill="#FFFFFF" />
      <rect x="29.5" y="16.5" width="2.2" height="7" fill="#B91C1C" />
      <path d="M18.4 24.5 14.6 34.4 18.4 32.8 20 26.5Z" fill="#111110" />
      <path d="M21.6 24.5 25.4 34.4 21.6 32.8 20 26.5Z" fill="#111110" />
      <rect x="16.2" y="13.6" width="7.6" height="11.6" rx="1.6" fill="#111110" />
      <rect x="18.6" y="16.4" width="2.8" height="2.8" rx="0.8" fill="#FFFFFF" />
    </svg>
  );
}

function BeltBadge({
  belt,
  degrees,
  className = 'h-3 w-9',
}: {
  belt: string;
  degrees: number;
  className?: string;
}) {
  const color = BELT_COLORS[belt] ?? '#111110';
  const stripeColor = belt === 'Branca' ? '#111110' : '#FFFFFF';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-end gap-[2px] overflow-hidden rounded-[2px] border border-[#111110]/20 pr-[3px]',
        className
      )}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {Array.from({ length: Math.min(degrees, 4) }).map((_, index) => (
        <span
          key={index}
          className="h-full w-[3px] shrink-0"
          style={{ backgroundColor: stripeColor }}
        />
      ))}
    </span>
  );
}

function SectionLabel({
  number,
  children,
  light = false,
}: {
  number: string;
  children: React.ReactNode;
  light?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em]',
        light ? 'text-neutral-400' : 'text-[#111110]/50'
      )}
    >
      <span className="h-1.5 w-1.5 bg-kp-red" />
      <span className="tabular-nums">{number}</span>
      <span className={cn('h-px w-6', light ? 'bg-white/20' : 'bg-[#111110]/20')} />
      <span>{children}</span>
    </div>
  );
}

function DashboardPreview() {
  const sidebarItems = [
    { label: 'Dashboard', icon: LayoutDashboard, active: true },
    { label: 'Alunos', icon: Users },
    { label: 'Presença', icon: CheckSquare },
    { label: 'Turmas', icon: CalendarClock },
    { label: 'Graduação', icon: Award },
  ];
  const kpis = [
    { label: 'Alunos ativos', value: '128' },
    { label: 'Inativos', value: '9' },
    { label: 'Turmas ativas', value: '14' },
    { label: 'A graduar', value: '7' },
  ];
  const presences = [
    { name: 'Marina Alves', time: '07:12' },
    { name: 'Diego Martins', time: '07:05' },
    { name: 'Lucas Prado', time: '06:58' },
  ];

  return (
    <div className="relative">
      <div
        className="absolute -right-3 -top-3 hidden h-full w-full border border-white/10 sm:block"
        aria-hidden="true"
      />
      <div className="relative border border-white/10 p-2 sm:p-3" style={{ backgroundColor: INK_SOFT }}>
        <div className="flex overflow-hidden bg-[#F4F1E8] text-[#111110]">
          <aside
            className="hidden w-40 shrink-0 flex-col p-3 text-white sm:flex"
            style={{ backgroundColor: INK }}
          >
            <div className="flex items-center gap-2 px-1 pb-4">
              <BrandMark className="h-7 w-7" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[10px] font-extrabold">Sua academia</p>
                <p className="truncate text-[8px] uppercase tracking-[0.18em] text-neutral-400">
                  Matriz
                </p>
              </div>
            </div>
            <nav className="space-y-1 text-[10px] font-medium">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-2 py-1.5',
                      item.active ? 'bg-kp-red text-white' : 'text-neutral-300'
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    {item.label}
                  </div>
                );
              })}
            </nav>
            <div className="mt-auto pt-4">
              <div className="h-1 w-full kp-stripes" />
            </div>
          </aside>

          <div className="min-w-0 flex-1 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[#111110]/50">
                  Visão geral
                </p>
                <p className="text-base font-extrabold tracking-tight">Dashboard</p>
              </div>
              <span className="border border-[#111110]/10 bg-white px-2 py-1 text-[9px] font-semibold text-[#111110]/60">
                Prévia ilustrativa
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {kpis.map((kpi) => (
                <div key={kpi.label} className="border border-[#111110]/10 bg-white p-3">
                  <p className="text-[9px] font-medium uppercase tracking-wider text-[#111110]/50">
                    {kpi.label}
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums tracking-tight">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-2 grid gap-2 sm:grid-cols-5">
              <div className="border border-[#111110]/10 bg-white p-3 sm:col-span-3">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-[#111110]/50">
                  Alunos por turma
                </p>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full border border-[#111110]/10 bg-[#111110]/10">
                  {GROUP_DISTRIBUTION.map((group) => (
                    <div
                      key={group.label}
                      title={`${group.label}: ${group.count}`}
                      style={{
                        width: `${(group.count / TOTAL_STUDENTS) * 100}%`,
                        backgroundColor: group.color,
                      }}
                    />
                  ))}
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10px] text-[#111110]/70">
                  {GROUP_DISTRIBUTION.map((group) => (
                    <li key={group.label} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-[2px] border border-[#111110]/15"
                          style={{ backgroundColor: group.color }}
                        />
                        {group.label}
                      </span>
                      <span className="font-semibold tabular-nums text-[#111110]">
                        {group.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-[#111110]/10 bg-white p-3 sm:col-span-2">
                <p className="text-[9px] font-semibold uppercase tracking-wider text-[#111110]/50">
                  Últimas presenças
                </p>
                <ul className="mt-3 space-y-2.5">
                  {presences.map((row) => (
                    <li
                      key={row.name}
                      className="flex items-center justify-between gap-2 text-[10px]"
                    >
                      <span className="truncate font-medium text-[#111110]">{row.name}</span>
                      <span className="tabular-nums text-[#111110]/50">{row.time}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing() {
  const { isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [annual, setAnnual] = useState(false);
  const year = new Date().getFullYear();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Cinturão — Gestão para academias de jiu-jitsu';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div
      className="min-h-screen font-sans text-[#111110] antialiased"
      style={{ ...LANDING_THEME, backgroundColor: INK }}
    >
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#111110]"
      >
        Pular para o conteúdo
      </a>

      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#111110]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-6">
          <Link to="/" className="flex items-center gap-3" aria-label="Cinturão, página inicial">
            <BrandMark />
            <span className="flex items-baseline gap-2">
              <span className="text-base font-extrabold tracking-tight text-white">Cinturão</span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-neutral-400 sm:inline">
                Gestão de academia
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Navegação principal">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-neutral-300 transition-colors hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="hidden h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-[#111110] transition-colors hover:bg-neutral-200 sm:inline-flex"
            >
              {isAuthenticated ? 'Ir para o painel' : 'Entrar'}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((previous) => !previous)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-white transition-colors hover:bg-white/10 md:hidden"
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="menu-mobile" className="border-t border-white/10 bg-[#111110] px-6 py-4 md:hidden">
            <nav className="flex flex-col" aria-label="Navegação móvel">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="border-b border-white/10 py-3 text-sm font-medium text-neutral-200 last:border-0"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white text-sm font-semibold text-[#111110]"
              >
                {isAuthenticated ? 'Ir para o painel' : 'Entrar'}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main id="conteudo">
        <section className="relative overflow-hidden bg-[#111110] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #ffffff 0, #ffffff 1px, transparent 1px, transparent 16px)',
            }}
          />
          <div className="relative mx-auto grid max-w-[1200px] gap-14 px-6 pb-20 pt-14 lg:grid-cols-12 lg:gap-10 lg:pb-28 lg:pt-24">
            <div className="lg:col-span-7">
              <div className="kp-rise flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-300">
                <span className="h-1.5 w-1.5 bg-kp-brand-on-sidebar" />
                Sistema de gestão para academias
              </div>

              <h1 className="kp-rise mt-7 text-balance text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
                Sua academia
                <br />
                não cabe em
                <br />
                <span className="text-kp-brand-on-sidebar">uma planilha.</span>
              </h1>

              <p className="kp-rise mt-6 max-w-xl text-base leading-relaxed text-neutral-300 sm:text-lg">
                Alunos, turmas, presença, graduação e documentos em um só painel. Com a marca da
                sua academia, controle de acesso por papel e o histórico de cada atleta.
              </p>

              <div className="kp-rise mt-9 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#planos"
                  className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-kp-red px-6 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110]"
                >
                  Ver planos
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </a>
                <Link
                  to="/login"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110]"
                >
                  Entrar no painel
                </Link>
              </div>

              <ul className="kp-rise mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-neutral-400">
                {[
                  'Multi-unidade',
                  'Marca própria por unidade',
                  'Faixas e graus',
                  'Acesso por papel',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1 w-1 bg-kp-brand-on-sidebar" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="kp-rise lg:col-span-5 lg:pt-4">
              <div className="relative">
                <div
                  className="absolute -left-3 -top-3 h-full w-full border border-white/15"
                  aria-hidden="true"
                />
                <div className="relative border border-white/10 bg-[#F4F1E8] text-[#111110]">
                  <div className="flex items-center justify-between border-b border-[#111110]/10 px-5 py-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#111110]/60">
                      Prévia do painel
                    </span>
                    <span className="text-[10px] font-medium text-[#111110]/50">Graduação</span>
                  </div>

                  <div className="px-5 py-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-kp-red">
                      Próximas graduações
                    </p>
                    <h2 className="mt-1 text-lg font-extrabold tracking-tight">
                      Quem está pronto para a próxima faixa
                    </h2>

                    <ul className="mt-4 divide-y divide-[#111110]/10">
                      {HERO_ROWS.map((row) => {
                        const initials = row.name
                          .split(' ')
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join('');
                        const eligible = row.classes >= row.goal;
                        const progress = Math.min(
                          100,
                          Math.round((row.classes / row.goal) * 100)
                        );
                        return (
                          <li key={row.name} className="py-3 first:pt-0 last:pb-0">
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#111110] text-[10px] font-bold text-white">
                                {initials}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="truncate text-sm font-bold">{row.name}</p>
                                  {eligible ? (
                                    <span className="shrink-0 bg-kp-red px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                                      Pronto
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-[10px] font-medium text-[#111110]/50">
                                      Faltam {row.goal - row.classes}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#111110]/60">
                                    <BeltBadge belt={row.belt} degrees={row.degrees} />
                                    Faixa {row.belt.toLowerCase()} · {row.degrees}{' '}
                                    {row.degrees === 1 ? 'grau' : 'graus'}
                                  </span>
                                  <span className="text-[10px] font-medium tabular-nums text-[#111110]/50">
                                    {row.classes} de {row.goal} aulas
                                  </span>
                                </div>
                                <div className="mt-1.5 h-1 w-full bg-[#111110]/10">
                                  <div
                                    className="h-full bg-kp-red"
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="border-t border-[#111110]/10 bg-white px-5 py-3 text-[11px] leading-relaxed text-[#111110]/60">
                    Elegibilidade calculada pela contagem de aulas desde a última graduação.
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="relative h-1.5 w-full kp-stripes" />
        </section>

        <section style={{ backgroundColor: PAPER }}>
          <div className="mx-auto max-w-[1200px] px-6 py-24 sm:py-32">
            <SectionLabel number="01">O problema</SectionLabel>

            <h2 className="mt-8 max-w-4xl text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
              Chamada no papel. Mensalidade no caderno. Graduação na memória do professor.
            </h2>

            <div className="mt-12 grid gap-10 lg:grid-cols-12">
              <p className="text-base leading-relaxed text-[#111110]/70 lg:col-span-5">
                Quando a academia cresce, o que era simples vira retrabalho: atestado vencido
                que ninguém viu, turma sem professor, aluno pronto para a próxima faixa que
                ninguém lembrou de avaliar. O Cinturão existe para tirar essa conta da cabeça
                do professor e colocá-la onde ela pode ser conferida.
              </p>

              <dl className="divide-y divide-[#111110]/10 border-t border-[#111110]/10 lg:col-span-6 lg:col-start-7">
                {[
                  {
                    term: 'Atestado vencido',
                    detail: 'O alerta só aparece quando alguém lembra de abrir a ficha do aluno.',
                  },
                  {
                    term: 'Faixa parada',
                    detail:
                      'Quem cumpriu as aulas para a próxima faixa se perde na contagem manual.',
                  },
                  {
                    term: 'Filial desencontrada',
                    detail: 'Cada unidade com uma lista diferente, sem padrão e sem histórico.',
                  },
                ].map((item) => (
                  <div
                    key={item.term}
                    className="grid gap-1 py-5 sm:grid-cols-[minmax(0,11rem)_1fr] sm:gap-6"
                  >
                    <dt className="text-sm font-bold">{item.term}</dt>
                    <dd className="text-sm leading-relaxed text-[#111110]/60">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className="mt-16 max-w-3xl border-l-2 border-kp-red pl-6 text-2xl font-extrabold leading-snug tracking-tight sm:text-3xl">
              Progresso não se dá de memória. Se dá com histórico.
            </p>
          </div>
        </section>

        <section id="recursos" className="scroll-mt-20 bg-white">
          <div className="mx-auto max-w-[1200px] px-6 py-24 sm:py-32">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-7">
                <SectionLabel number="02">O que o Cinturão resolve</SectionLabel>
                <h2 className="mt-8 text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                  Tudo o que a rotina da academia pede.
                </h2>
              </div>
              <p className="text-base leading-relaxed text-[#111110]/70 lg:col-span-5">
                Sem módulo que ninguém usa: cada tela existe porque o tatame pede. Do cadastro
                do aluno novo à faixa de quem bateu a meta de aulas.
              </p>
            </div>

            <div className="mt-14 grid gap-x-12 md:grid-cols-2">
              {FEATURES.map((feature) => (
                <article
                  key={feature.number}
                  className="grid grid-cols-[2.25rem_1fr] gap-4 border-t border-[#111110]/15 py-8"
                >
                  <span className="pt-1 text-xs font-semibold tabular-nums text-kp-red">
                    {feature.number}
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight">{feature.title}</h3>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#111110]/70">
                      {feature.description}
                    </p>
                    <ul className="mt-4 space-y-1.5">
                      {feature.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-sm text-[#111110]/70"
                        >
                          <span className="mt-2 h-1 w-1 shrink-0 bg-kp-red" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="painel" className="scroll-mt-20 bg-[#111110] text-white">
          <div className="mx-auto max-w-[1200px] px-6 py-24 sm:py-32">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-4">
                <SectionLabel number="03" light>
                  Por dentro do painel
                </SectionLabel>
                <h2 className="mt-8 text-balance text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-4xl">
                  O painel que o professor entende em cinco segundos.
                </h2>
                <p className="mt-5 text-base leading-relaxed text-neutral-400">
                  Sem curva de aprendizado: os números que importam ficam na primeira tela e o
                  resto está a um clique.
                </p>

                <ul className="mt-8 space-y-3">
                  {[
                    'Resumo de alunos por status e turma',
                    'Turmas e presenças do dia',
                    'Quem está pronto para a próxima graduação',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-neutral-200">
                      <span className="mt-2 h-1 w-1 shrink-0 bg-kp-brand-on-sidebar" />
                      {item}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/login"
                  className="group mt-9 inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-kp-red px-6 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110]"
                >
                  Entrar no painel
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>

              <div className="lg:col-span-8">
                <DashboardPreview />
              </div>
            </div>
          </div>
        </section>

        <section id="planos" className="scroll-mt-20" style={{ backgroundColor: PAPER }}>
          <div className="mx-auto max-w-[1200px] px-6 py-24 sm:py-32">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <SectionLabel number="04">Planos</SectionLabel>
                <h2 className="mt-8 text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                  Um plano para cada tamanho de academia.
                </h2>
                <p className="mt-5 text-base leading-relaxed text-[#111110]/70">
                  Valores mensais em reais, por academia. Escolha pelo número de alunos e
                  unidades.
                </p>
              </div>

              <div
                className="inline-flex self-start border border-[#111110]/15 bg-white p-1 lg:self-auto"
                role="group"
                aria-label="Periodicidade da cobrança"
              >
                <button
                  type="button"
                  onClick={() => setAnnual(false)}
                  aria-pressed={!annual}
                  className={cn(
                    'h-10 px-4 text-sm font-semibold transition-colors',
                    !annual
                      ? 'bg-[#111110] text-white'
                      : 'text-[#111110]/60 hover:text-[#111110]'
                  )}
                >
                  Mensal
                </button>
                <button
                  type="button"
                  onClick={() => setAnnual(true)}
                  aria-pressed={annual}
                  className={cn(
                    'flex h-10 items-center gap-2 px-4 text-sm font-semibold transition-colors',
                    annual
                      ? 'bg-[#111110] text-white'
                      : 'text-[#111110]/60 hover:text-[#111110]'
                  )}
                >
                  Anual
                  <span
                    className={cn(
                      'px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em]',
                      annual ? 'bg-kp-red text-white' : 'bg-kp-red/10 text-kp-red'
                    )}
                  >
                    2 meses grátis
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-12 grid gap-4 lg:grid-cols-3">
              {PLANS.map((plan) => {
                const price = annual ? plan.annual : plan.monthly;
                const monthlyEquivalent = plan.annual / 12;
                return (
                  <article
                    key={plan.id}
                    className={cn(
                      'flex flex-col border p-7',
                      plan.featured
                        ? 'border-[#111110] bg-[#111110] text-white'
                        : 'border-[#111110]/15 bg-white'
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-extrabold tracking-tight">{plan.name}</h3>
                      {plan.featured && (
                        <span className="bg-kp-red px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                          Mais escolhido
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        'mt-2 min-h-[2.5rem] text-sm leading-relaxed',
                        plan.featured ? 'text-neutral-400' : 'text-[#111110]/60'
                      )}
                    >
                      {plan.tagline}
                    </p>

                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span className="text-sm font-semibold">R$</span>
                      <span className="text-4xl font-extrabold tabular-nums tracking-tight">
                        {currency.format(price)}
                      </span>
                      <span
                        className={cn(
                          'text-sm font-medium',
                          plan.featured ? 'text-neutral-400' : 'text-[#111110]/60'
                        )}
                      >
                        /{annual ? 'ano' : 'mês'}
                      </span>
                    </div>
                    <p
                      className={cn(
                        'mt-1.5 min-h-[1.25rem] text-xs',
                        plan.featured ? 'text-neutral-400' : 'text-[#111110]/50'
                      )}
                    >
                      {annual
                        ? `Equivale a R$ ${monthlyEquivalent.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}/mês`
                        : 'Cobrança mensal'}
                    </p>

                    <ul
                      className={cn(
                        'mt-6 flex-1 space-y-2.5 border-t pt-6 text-sm',
                        plan.featured ? 'border-white/10' : 'border-[#111110]/10'
                      )}
                    >
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={cn(
                              'mt-0.5 h-4 w-4 shrink-0',
                              plan.featured ? 'text-kp-brand-on-sidebar' : 'text-kp-red'
                            )}
                          />
                          <span className={plan.featured ? 'text-neutral-200' : 'text-[#111110]/80'}>
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <Link
                      to="/login"
                      className={cn(
                        'mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                        plan.featured
                          ? 'bg-kp-red text-white hover:bg-kp-red-dark focus-visible:ring-white focus-visible:ring-offset-[#111110]'
                          : 'border border-[#111110]/20 text-[#111110] hover:bg-[#111110] hover:text-white focus-visible:ring-[#111110] focus-visible:ring-offset-white'
                      )}
                    >
                      Escolher {plan.name}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </article>
                );
              })}
            </div>

            <p className="mt-6 text-xs leading-relaxed text-[#111110]/50">
              Valores em reais (BRL). A contratação e a liberação do acesso são feitas pela
              equipe Cinturão.
            </p>
          </div>
        </section>

        <section id="duvidas" className="scroll-mt-20 bg-white">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-6 py-24 sm:py-32 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <SectionLabel number="05">Dúvidas</SectionLabel>
              <h2 className="mt-8 text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                Perguntas que aparecem antes do primeiro login.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#111110]/70">
                Se ficar qualquer dúvida, entre no painel para ver por dentro.
              </p>
            </div>

            <div className="border-t border-[#111110]/15 lg:col-span-7 lg:col-start-6">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question} className="group border-b border-[#111110]/15">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-base font-bold tracking-tight [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <Plus className="mt-0.5 h-4 w-4 shrink-0 text-kp-red transition-transform duration-200 group-open:rotate-45" />
                  </summary>
                  <p className="max-w-2xl pb-6 text-sm leading-relaxed text-[#111110]/70">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-[#111110]/10" style={{ backgroundColor: PAPER }}>
          <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#111110]/50">
              <span className="h-1.5 w-1.5 bg-kp-red" />
              No radar
            </p>
            <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm font-semibold">
              <li>Financeiro e mensalidades</li>
              <li>Portal do aluno</li>
              <li>Avisos por WhatsApp</li>
            </ul>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#111110] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #ffffff 0, #ffffff 1px, transparent 1px, transparent 16px)',
            }}
          />
          <div className="relative mx-auto max-w-[1200px] px-6 py-24 text-center sm:py-32">
            <BrandMark className="mx-auto h-20 w-20" />
            <h2 className="mx-auto mt-8 max-w-3xl text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
              Coloque a academia em ordem.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-neutral-400">
              Entre no painel ou fale com a equipe Cinturão para liberar o acesso da sua unidade.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/login"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-kp-red px-6 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110]"
              >
                Entrar no painel
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#planos"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111110]"
              >
                Ver planos
              </a>
            </div>
          </div>
          <div className="relative h-1.5 w-full kp-stripes" />
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#111110] text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-12 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-3">
              <BrandMark />
              <span className="text-base font-extrabold tracking-tight">Cinturão</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">
              Sistema de gestão para academias de jiu-jitsu e artes marciais.
            </p>
          </div>

          <nav
            className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm text-neutral-400 sm:grid-cols-3"
            aria-label="Links do rodapé"
          >
            <a href="#recursos" className="transition-colors hover:text-white">
              Recursos
            </a>
            <a href="#painel" className="transition-colors hover:text-white">
              Por dentro
            </a>
            <a href="#planos" className="transition-colors hover:text-white">
              Planos
            </a>
            <a href="#duvidas" className="transition-colors hover:text-white">
              Dúvidas
            </a>
            <Link to="/login" className="transition-colors hover:text-white">
              Entrar
            </Link>
          </nav>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-6 py-5 text-xs text-neutral-400 sm:flex-row sm:items-center sm:justify-between">
            <span>© {year} Cinturão. Todos os direitos reservados.</span>
            <span>Feito para academias de todos os tamanhos.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
