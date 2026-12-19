import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { getBrowserSupabaseClient, isBrowserSupabaseConfigured } from '../lib/supabase.ts';
import type { AuthUser, SystemStatus } from '../shared/types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  status: SystemStatus | null;
  isLoading: boolean;
  isAdmin: boolean;
  isAuthorizedCollaborator: boolean;
  refreshStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (params: {
    email: string;
    password: string;
    full_name: string;
    organization?: string;
  }) => Promise<AuthUser>;
  bootstrapAdmin: (params: {
    email: string;
    password: string;
    full_name: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshStatus = useCallback(async () => {
    const data = await apiRequest<SystemStatus>('/status');
    setStatus(data);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const s = await apiRequest<SystemStatus>('/status');
        if (!active) return;
        setStatus(s);

        if (s.supabase_configured && isBrowserSupabaseConfigured) {
          const client = getBrowserSupabaseClient();
          if (client) {
            const { data } = await client.auth.getSession();
            const token = data.session?.access_token ?? null;
            setAuthToken(token);
            if (token) {
              const me = await apiRequest<{ user: AuthUser }>('/auth/me').catch(() => null);
              if (active && me) setUser(me.user);
            }
          }
        }
      } catch {
        // Silencioso en arranque; las vistas manejan estado de error explícito
      } finally {
        if (active) setIsLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    if (status?.supabase_configured && isBrowserSupabaseConfigured) {
      const client = getBrowserSupabaseClient()!;
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        throw new Error(error?.message || 'Credenciales inválidas.');
      }
      setAuthToken(data.session.access_token);
      const me = await apiRequest<{ user: AuthUser }>('/auth/me');
      setUser(me.user);
      return me.user;
    }

    const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  }, [status?.supabase_configured]);

  const register = useCallback(
    async (params: { email: string; password: string; full_name: string; organization?: string }) => {
      if (status?.supabase_configured && isBrowserSupabaseConfigured) {
        const client = getBrowserSupabaseClient()!;
        const { data, error } = await client.auth.signUp({
          email: params.email,
          password: params.password,
          options: { data: { full_name: params.full_name, organization: params.organization } },
        });
        if (error) throw new Error(error.message);
        if (data.session) {
          setAuthToken(data.session.access_token);
          const me = await apiRequest<{ user: AuthUser }>('/auth/me');
          setUser(me.user);
          return me.user;
        }
        throw new Error('Revisa tu correo para confirmar la cuenta antes de iniciar sesión.');
      }

      const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [status?.supabase_configured]
  );

  const bootstrapAdmin = useCallback(
    async (params: { email: string; password: string; full_name: string }) => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshStatus();
      return res.user;
    },
    [refreshStatus]
  );

  const logout = useCallback(async () => {
    if (status?.supabase_configured && isBrowserSupabaseConfigured) {
      await getBrowserSupabaseClient()?.auth.signOut();
    }
    setAuthToken(null);
    setUser(null);
  }, [status?.supabase_configured]);

  const isAdmin = Boolean(user?.roles.includes('admin'));
  const isAuthorizedCollaborator = Boolean(
    isAdmin || (user?.roles.includes('collaborator') && user?.is_authorized_collaborator)
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        isLoading,
        isAdmin,
        isAuthorizedCollaborator,
        refreshStatus,
        login,
        register,
        bootstrapAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  return ctx;
}
