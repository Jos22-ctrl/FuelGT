import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ApiError, apiRequest, setAuthToken } from '../lib/api.ts';
import { getBrowserSupabaseClient, isBrowserSupabaseConfigured } from '../lib/supabase.ts';
import type { AppRole, AuthUser, SystemStatus } from '../shared/types.ts';

function translateSupabaseAuthError(message: string | undefined, fallback: string): string {
  const msg = (message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Demasiados intentos seguidos. Espera un momento e intenta nuevamente.';
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return 'Ya existe una cuenta registrada con este correo electrónico.';
  }
  return message || fallback;
}

async function resolveSupabaseUserFallback(supabaseUser: SupabaseUser): Promise<AuthUser> {
  const client = getBrowserSupabaseClient();
  let fullName =
    typeof supabaseUser.user_metadata?.full_name === 'string' &&
    supabaseUser.user_metadata.full_name.trim()
      ? supabaseUser.user_metadata.full_name.trim()
      : supabaseUser.email ?? 'Usuario';
  let organization =
    typeof supabaseUser.user_metadata?.organization === 'string'
      ? supabaseUser.user_metadata.organization
      : null;
  let isAuthorizedCollaborator = false;
  let departmentId: string | null = null;
  let createdAt = supabaseUser.created_at;
  let roles: AppRole[] = ['collaborator'];

  if (client) {
    try {
      const [profileRes, rolesRes] = await Promise.all([
        client.from('profiles').select('*').eq('id', supabaseUser.id).maybeSingle(),
        client.from('user_roles').select('role').eq('user_id', supabaseUser.id),
      ]);
      if (!profileRes.error && profileRes.data) {
        fullName = profileRes.data.full_name || fullName;
        organization = profileRes.data.organization ?? organization;
        isAuthorizedCollaborator = Boolean(profileRes.data.is_authorized_collaborator);
        departmentId = profileRes.data.department_id ?? null;
        createdAt = profileRes.data.created_at || createdAt;
      }
      if (!rolesRes.error && Array.isArray(rolesRes.data) && rolesRes.data.length > 0) {
        roles = rolesRes.data.map((r: { role: AppRole }) => r.role);
      }
    } catch {
      // Mantener perfil básico de Supabase Auth si PostgREST no responde
    }
  }

  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? '',
    full_name: fullName,
    organization,
    roles,
    is_authorized_collaborator: isAuthorizedCollaborator,
    department_id: departmentId,
    created_at: createdAt,
  };
}

async function fetchAuthUserWithFallback(supabaseUser: SupabaseUser): Promise<AuthUser> {
  try {
    const me = await apiRequest<{ user: AuthUser }>('/auth/me');
    return me.user;
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 0;
    // Si el servidor tuvo un error temporal (502/503/504/red), usar la sesión verificada de Supabase
    if (status === 0 || status >= 500) {
      return resolveSupabaseUserFallback(supabaseUser);
    }
    throw err;
  }
}

interface AuthContextValue {
  user: AuthUser | null;
  status: SystemStatus | null;
  isLoading: boolean;
  isAdmin: boolean;
  isAuthorizedCollaborator: boolean;
  isSupabaseAuthActive: boolean;
  refreshStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (params: {
    email: string;
    password: string;
    full_name: string;
    organization?: string;
  }) => Promise<AuthUser>;
  resetPassword: (email: string) => Promise<void>;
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

  // Si el cliente tiene credenciales Supabase, preferir Supabase Auth incluso si /api/v1/status falló temporalmente
  const isSupabaseAuthActive =
    status === null
      ? isBrowserSupabaseConfigured
      : Boolean(status.supabase_configured && isBrowserSupabaseConfigured);

  const refreshStatus = useCallback(async () => {
    const data = await apiRequest<SystemStatus>('/status');
    setStatus(data);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    async function init() {
      try {
        const s = await apiRequest<SystemStatus>('/status').catch(() => null);
        if (!active) return;
        if (s) setStatus(s);

        const shouldUseSupabase =
          s === null
            ? isBrowserSupabaseConfigured
            : Boolean(s.supabase_configured && isBrowserSupabaseConfigured);

        if (shouldUseSupabase) {
          const client = getBrowserSupabaseClient();
          if (client) {
            const { data } = await client.auth.getSession();
            const token = data.session?.access_token ?? null;
            setAuthToken(token);
            if (token && data.session?.user) {
              const resolved = await fetchAuthUserWithFallback(data.session.user).catch(() => null);
              if (active && resolved) setUser(resolved);
            }

            const { data: listener } = client.auth.onAuthStateChange(
              async (_event, session) => {
                if (!active) return;
                const nextToken = session?.access_token ?? null;
                setAuthToken(nextToken);
                if (nextToken && session?.user) {
                  const resolved = await fetchAuthUserWithFallback(session.user).catch(() => null);
                  if (active && resolved) setUser(resolved);
                } else {
                  setUser(null);
                }
              }
            );
            unsubscribe = () => listener.subscription.unsubscribe();
          }
        }
      } catch {
        // Las vistas muestran estados de error si falla la API
      } finally {
        if (active) setIsLoading(false);
      }
    }

    init();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseAuthActive) {
        const client = getBrowserSupabaseClient()!;
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error || !data.session || !data.user) {
          throw new Error(
            translateSupabaseAuthError(error?.message, 'Credenciales inválidas en Supabase.')
          );
        }
        setAuthToken(data.session.access_token);
        const resolved = await fetchAuthUserWithFallback(data.user);
        setUser(resolved);
        return resolved;
      }

      const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [isSupabaseAuthActive]
  );

  const register = useCallback(
    async (params: { email: string; password: string; full_name: string; organization?: string }) => {
      const normalizedEmail = params.email.trim().toLowerCase();

      if (isSupabaseAuthActive) {
        // Registrar mediante el servidor con email_confirm: true para no exigir confirmación por ahora
        await apiRequest<{ mode?: string; email_confirmed?: boolean; user: AuthUser }>(
          '/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({ ...params, email: normalizedEmail }),
          }
        );

        const client = getBrowserSupabaseClient()!;
        const { data, error } = await client.auth.signInWithPassword({
          email: normalizedEmail,
          password: params.password,
        });
        if (error || !data.session || !data.user) {
          throw new Error(
            translateSupabaseAuthError(
              error?.message,
              'Cuenta creada, pero no se pudo iniciar sesión automáticamente.'
            )
          );
        }
        setAuthToken(data.session.access_token);
        const resolved = await fetchAuthUserWithFallback(data.user);
        setUser(resolved);
        return resolved;
      }

      const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...params, email: normalizedEmail }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [isSupabaseAuthActive]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      if (!isSupabaseAuthActive) {
        throw new Error(
          'El restablecimiento de contraseña por correo requiere conectar Supabase Auth (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY).'
        );
      }
      const client = getBrowserSupabaseClient()!;
      const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/colaboradores`,
      });
      if (error) {
        throw new Error(
          translateSupabaseAuthError(error.message, 'No se pudo enviar el enlace de recuperación.')
        );
      }
    },
    [isSupabaseAuthActive]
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
    if (isSupabaseAuthActive) {
      await getBrowserSupabaseClient()?.auth.signOut();
    }
    setAuthToken(null);
    setUser(null);
  }, [isSupabaseAuthActive]);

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
        isSupabaseAuthActive,
        refreshStatus,
        login,
        register,
        resetPassword,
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
