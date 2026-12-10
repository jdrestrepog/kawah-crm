import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Database } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

type UserProfile = Database['public']['Tables']['user_profiles']['Row'];
type Company = Database['public']['Tables']['companies']['Row'];

interface AuthContextValue {
  session: Session | null;
  profile: UserProfile | null;
  company: Company | null;
  /** Superadministrador de plataforma (equipo Kawah). */
  isPlatformAdmin: boolean;
  /** Error al cargar perfil o empresa; nunca se trata como "sin empresa" en silencio. */
  loadError: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface UserContext {
  profile: UserProfile | null;
  company: Company | null;
  isPlatformAdmin: boolean;
}

async function loadUserContext(userId: string): Promise<UserContext> {
  const [profileRes, platformRes] = await Promise.all([
    supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.rpc('am_i_platform_admin'),
  ]);
  if (profileRes.error) throw new Error(`Perfil: ${profileRes.error.message}`);
  if (platformRes.error) throw new Error(`Plataforma: ${platformRes.error.message}`);

  let company: Company | null = null;
  if (profileRes.data) {
    const companyRes = await supabase
      .from('companies')
      .select('*')
      .eq('id', profileRes.data.company_id)
      .maybeSingle();
    if (companyRes.error) throw new Error(`Empresa: ${companyRes.error.message}`);
    company = companyRes.data;
  }

  return { profile: profileRes.data, company, isPlatformAdmin: platformRes.data === true };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [context, setContext] = useState<UserContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const userId = session?.user.id ?? null;

  // 1. Sesión: el callback de Supabase solo guarda la sesión (consultar aquí puede bloquear el cliente).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // 2. Perfil, empresa y rol de plataforma: se cargan cuando cambia el usuario.
  useEffect(() => {
    let active = true;
    if (!userId) {
      queueMicrotask(() => {
        if (!active) return;
        setContext(null);
        setLoadError(null);
      });
      return () => {
        active = false;
      };
    }
    queueMicrotask(() => {
      if (!active) return;
      setContext(null);
      setLoadError(null);
    });
    loadUserContext(userId)
      .then((ctx) => active && setContext(ctx))
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'Error desconocido');
        setContext({ profile: null, company: null, isPlatformAdmin: false });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function signOut() {
    await supabase.auth.signOut();
  }

  const loading = !sessionReady || (userId !== null && context === null);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: context?.profile ?? null,
        company: context?.company ?? null,
        isPlatformAdmin: context?.isPlatformAdmin ?? false,
        loadError,
        loading,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
