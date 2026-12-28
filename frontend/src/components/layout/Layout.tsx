import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import type { SidebarState } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '@/context/AuthContext';
import { getBrandThemeStyle } from '@/utils/branding';
import { cn } from '@/utils/cn';

const SIDEBAR_STORAGE_KEY = 'keybjj:sidebar-state';
const LEGACY_SIDEBAR_STORAGE_KEY = 'keybjj:sidebar-open';

function readInitialSidebarState(): SidebarState {
  try {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === 'expanded' || stored === 'collapsed' || stored === 'hidden') {
      return stored;
    }
    if (localStorage.getItem(LEGACY_SIDEBAR_STORAGE_KEY) === 'false') {
      return 'hidden';
    }
  } catch {
    // ignore storage errors
  }
  return 'expanded';
}

interface LayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function Layout({ title, subtitle, children }: LayoutProps) {
  const [sidebarState, setSidebarState] = useState<SidebarState>(readInitialSidebarState);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { tenant } = useAuth();
  const brandStyle = getBrandThemeStyle(
    tenant?.branding?.primaryColor,
    tenant?.branding?.sidebarColor
  );

  const updateSidebarState = useCallback((next: SidebarState) => {
    setSidebarState(next);
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
      localStorage.removeItem(LEGACY_SIDEBAR_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    updateSidebarState(sidebarState === 'hidden' ? 'expanded' : 'hidden');
  }, [sidebarState, updateSidebarState]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50" style={brandStyle}>
      <Sidebar
        state={sidebarState}
        mobileOpen={mobileOpen}
        onStateChange={updateSidebarState}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={cn(
          'flex min-h-screen min-w-0 flex-col transition-[padding-left] duration-300 ease-out motion-reduce:transition-none',
          sidebarState === 'expanded' && 'lg:pl-64',
          sidebarState === 'collapsed' && 'lg:pl-[76px]',
          sidebarState === 'hidden' && 'lg:pl-0'
        )}
      >
        <Header
          title={title}
          subtitle={subtitle}
          sidebarVisible={sidebarState !== 'hidden'}
          onToggleSidebar={toggleSidebar}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
