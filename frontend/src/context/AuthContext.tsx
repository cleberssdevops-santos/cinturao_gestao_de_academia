import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthResponse, Role, Tenant, TenantBranding, User } from '@/types';
import { apiRequest, refreshAccessToken, setAccessToken } from '@/utils/api';
import { saveLastBrand } from '@/utils/branding';

interface AuthContextValue {
  user: User | null;
  tenant: Tenant | null;
  role: Role | null;
  availableTenants: Tenant[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, tenantSlug?: string) => Promise<void>;
  logout: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
  refreshTenants: () => Promise<void>;
  updateTenantBranding: (branding: TenantBranding) => void;
  hasRole: (roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [availableTenants, setAvailableTenants] = useState<Tenant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback((data: AuthResponse) => {
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    setUser(data.user);
    setTenant(data.tenant);
    setRole(data.role);
    setAvailableTenants(data.availableTenants);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setTenant(null);
    setRole(null);
    setAvailableTenants([]);
  }, []);

  useEffect(() => {
    if (tenant?.branding) {
      saveLastBrand({ tenant, branding: tenant.branding });
    }
  }, [tenant]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const refreshed = await refreshAccessToken();
      if (!refreshed) {
        if (active) setIsLoading(false);
        return;
      }
      try {
        const data = await apiRequest<AuthResponse>('/auth/me', {}, false);
        if (active) applySession(data);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setIsLoading(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (email: string, password: string, tenantSlug?: string) => {
      const data = await apiRequest<AuthResponse>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, tenantSlug }),
        },
        false
      );
      applySession(data);
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' }, false);
    } catch {
      // ignore network errors on logout
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const switchTenant = useCallback(
    async (tenantId: string) => {
      const data = await apiRequest<AuthResponse>('/auth/switch-tenant', {
        method: 'POST',
        body: JSON.stringify({ tenantId }),
      });
      applySession(data);
    },
    [applySession]
  );

  const refreshTenants = useCallback(async () => {
    const data = await apiRequest<AuthResponse>('/auth/me');
    setTenant((current) => current?.id === data.tenant.id ? data.tenant : current);
    setAvailableTenants(data.availableTenants);
  }, []);

  const updateTenantBranding = useCallback((branding: TenantBranding) => {
    setTenant((currentTenant) =>
      currentTenant ? { ...currentTenant, branding } : currentTenant
    );
  }, []);

  const hasRole = useCallback(
    (roles: Role[]) => (role ? roles.includes(role) : false),
    [role]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        role,
        availableTenants,
        isLoading,
        isAuthenticated: Boolean(user && tenant),
        login,
        logout,
        switchTenant,
        refreshTenants,
        updateTenantBranding,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider');
  }
  return context;
}
