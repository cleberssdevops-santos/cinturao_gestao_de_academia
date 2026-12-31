import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  Palette,
  PanelLeftClose,
  QrCode,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

export type SidebarState = 'expanded' | 'collapsed' | 'hidden';

interface SidebarProps {
  state: SidebarState;
  mobileOpen: boolean;
  onStateChange: (state: SidebarState) => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  state,
  mobileOpen,
  onStateChange,
  onCloseMobile,
}: SidebarProps) {
  const { hasRole, tenant } = useAuth();
  const mobilePanelRef = useRef<HTMLDivElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);

  const brandName =
    tenant?.branding?.brandName?.trim() || tenant?.name || 'KEYBJJ';
  const brandTagline =
    tenant?.branding?.brandTagline?.trim() || 'Gestão de academia';

  const mainItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/athletes', label: 'Atletas', icon: Users },
    { to: '/check-in', label: 'Check-in', icon: CheckSquare },
    { to: '/kiosk', label: 'Quiosque', icon: QrCode },
    { to: '/classes', label: 'Turmas', icon: CalendarClock },
    { to: '/schedule', label: 'Grade semanal', icon: CalendarDays },
    { to: '/trials', label: 'Aulas experimentais', icon: UserPlus },
    { to: '/graduations', label: 'Graduações', icon: Award },
    { to: '/reports', label: 'Relatórios', icon: BarChart3 },
  ];

  const adminItems = [
    ...(hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER'])
      ? [{ to: '/users', label: 'Usuários', icon: ShieldCheck }]
      : []),
    ...(hasRole(['SUPER_ADMIN'])
      ? [{ to: '/tenants', label: 'Unidades', icon: Building2 }]
      : []),
    ...(hasRole(['SUPER_ADMIN', 'TENANT_ADMIN'])
      ? [{ to: '/branding', label: 'Identidade visual', icon: Palette }]
      : []),
  ];

  useEffect(() => {
    const panel = mobilePanelRef.current;
    if (!panel) return;
    if (mobileOpen) panel.removeAttribute('inert');
    else panel.setAttribute('inert', '');
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    mobileCloseRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const panel = mobilePanelRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [mobileOpen]);

  const renderNavItem = (
    item: { to: string; label: string; icon: typeof Users },
    collapsed: boolean
  ) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onCloseMobile}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
            isActive
              ? 'bg-kp-red text-white shadow-sm shadow-kp-red/30 ring-1 ring-kp-brand-on-sidebar'
              : 'text-neutral-300 hover:bg-white/10 hover:text-white',
            collapsed && 'justify-center px-2'
          )
        }
      >
        <Icon className="h-4.5 w-4.5 shrink-0" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </NavLink>
    );
  };

  const renderSidebarContent = (
    variant: 'desktop' | 'mobile',
    collapsed: boolean
  ) => (
    <div className="flex h-full flex-col bg-kp-sidebar text-white">
      {/* Brand header */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-white/10 px-4',
          collapsed ? 'justify-center' : 'justify-between gap-3'
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={tenant?.branding?.logoData || '/logo-kp.jpg'}
            alt={`Logo ${brandName}`}
            title={collapsed ? brandName : undefined}
            className="h-10 w-10 shrink-0 rounded-full border border-white/20 bg-white object-contain"
          />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-extrabold tracking-wide text-white">
                {brandName}
              </p>
              <p className="truncate text-[10px] font-medium uppercase tracking-widest text-neutral-400">
                {brandTagline}
              </p>
            </div>
          )}
        </div>
        {variant === 'mobile' && (
          <button
            ref={mobileCloseRef}
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Fechar menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div>
          {!collapsed && (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Principal
            </p>
          )}
          <div className="space-y-1">
            {mainItems.map((item) => renderNavItem(item, collapsed))}
          </div>
        </div>

        {adminItems.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Administração
              </p>
            )}
            <div className="space-y-1">
              {adminItems.map((item) => renderNavItem(item, collapsed))}
            </div>
          </div>
        )}
      </nav>

      {/* Accent stripe reminiscent of logo */}
      <div className="h-1.5 w-full kp-stripes opacity-90" />

      {/* Collapse / hide controls (desktop) */}
      {variant === 'desktop' && (
        <div
          className={cn(
            'flex border-t border-white/10 p-3',
            collapsed ? 'flex-col items-center gap-1' : 'items-center gap-1'
          )}
        >
          {collapsed ? (
            <>
              <button
                type="button"
                onClick={() => onStateChange('expanded')}
                title="Expandir menu"
                aria-label="Expandir menu"
                className="flex w-full items-center justify-center rounded-xl px-2 py-2 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onStateChange('hidden')}
                title="Ocultar menu"
                aria-label="Ocultar menu"
                className="flex w-full items-center justify-center rounded-xl px-2 py-2 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onStateChange('collapsed')}
                className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ChevronsLeft className="h-4 w-4 shrink-0" />
                <span className="truncate">Recolher menu</span>
              </button>
              <button
                type="button"
                onClick={() => onStateChange('hidden')}
                title="Ocultar menu"
                aria-label="Ocultar menu"
                className="flex shrink-0 items-center justify-center rounded-xl p-2 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  const isCollapsed = state === 'collapsed';
  const isHidden = state === 'hidden';

  return (
    <>
      {/* Desktop sidebar: expanded, icon rail or fully hidden */}
      <aside
        id="main-sidebar"
        aria-label="Menu principal"
        aria-hidden={isHidden}
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden shadow-[8px_0_32px_-16px_rgba(0,0,0,0.35)] lg:block',
          'transition-[transform,width,visibility] duration-300 ease-out motion-reduce:transition-none',
          isCollapsed ? 'w-[76px]' : 'w-64',
          isHidden ? 'invisible -translate-x-full' : 'visible translate-x-0'
        )}
      >
        {renderSidebarContent('desktop', isCollapsed)}
      </aside>

      {/* Mobile slide-over drawer */}
      <div
        className={cn(
          'fixed inset-0 z-50 lg:hidden',
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        )}
        aria-hidden={!mobileOpen}
      >
        <div
          className={cn(
            'absolute inset-0 bg-slate-950/60 transition-opacity duration-300 ease-out motion-reduce:transition-none',
            mobileOpen ? 'opacity-100 backdrop-blur-sm' : 'opacity-0'
          )}
          onClick={onCloseMobile}
        />
        <div
          ref={mobilePanelRef}
          id="main-sidebar-mobile"
          role="dialog"
          aria-modal="true"
          aria-label="Menu principal"
          className={cn(
            'absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl',
            'transition-transform duration-300 ease-out motion-reduce:transition-none',
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {renderSidebarContent('mobile', false)}
        </div>
      </div>
    </>
  );
}
