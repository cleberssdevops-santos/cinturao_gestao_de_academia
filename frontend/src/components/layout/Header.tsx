import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABELS } from '@/utils/belt';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ChangePasswordModal } from '@/components/layout/ChangePasswordModal';

interface HeaderProps {
  title: string;
  subtitle?: string;
  sidebarVisible: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({
  title,
  subtitle,
  sidebarVisible,
  onToggleSidebar,
  onOpenMobileMenu,
}: HeaderProps) {
  const { user, tenant, role, availableTenants, switchTenant, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  const handleTenantChange = async (tenantId: string) => {
    if (!tenantId || tenantId === tenant?.id) return;
    setIsSwitching(true);
    try {
      await switchTenant(tenantId);
      toast.success('Unidade alternada com sucesso.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao trocar de unidade.');
    } finally {
      setIsSwitching(false);
    }
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success('Sessão encerrada com sucesso.');
    } finally {
      setIsLoggingOut(false);
      setConfirmLogoutOpen(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              aria-label="Abrir menu"
              aria-haspopup="dialog"
              aria-controls="main-sidebar-mobile"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              className="hidden rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:inline-flex"
              aria-label={sidebarVisible ? 'Ocultar menu' : 'Abrir menu'}
              aria-controls="main-sidebar"
              aria-expanded={sidebarVisible}
            >
              {sidebarVisible ? (
                <PanelLeftClose className="h-5 w-5" />
              ) : (
                <PanelLeftOpen className="h-5 w-5" />
              )}
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Tenant selector */}
            {availableTenants.length > 0 && (
              <div className="relative hidden items-center md:flex">
                <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <select
                  value={tenant?.id || ''}
                  onChange={(e) => handleTenantChange(e.target.value)}
                  disabled={isSwitching || availableTenants.length <= 1}
                  className="appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-kp-red focus:bg-white focus:outline-none disabled:cursor-default disabled:opacity-90"
                  aria-label="Selecionar unidade"
                >
                  {availableTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {availableTenants.length > 1 && (
                  <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
                )}
              </div>
            )}

            {/* Role badge */}
            {role && (
              <span className="hidden rounded-lg border border-kp-red/20 bg-kp-red/10 px-2.5 py-1 text-[11px] font-semibold text-kp-red sm:inline-flex">
                {ROLE_LABELS[role]}
              </span>
            )}

            {/* User & logout */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              <div className="hidden text-right leading-tight lg:block">
                <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                <p className="text-[11px] text-slate-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setChangePasswordOpen(true)}
                title="Alterar senha"
                aria-label="Alterar senha"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Senha</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-kp-red"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onSuccess={async () => {
          setChangePasswordOpen(false);
          await logout();
          navigate('/login', { replace: true });
        }}
      />

      <ConfirmDialog
        open={confirmLogoutOpen}
        title="Encerrar sessão?"
        description={`Você será desconectado do painel administrativo ${
          tenant?.name || 'KeyBJJ'
        }. Deseja realmente sair?`}
        confirmLabel="Sair do sistema"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isLoggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setConfirmLogoutOpen(false)}
      />
    </>
  );
}
