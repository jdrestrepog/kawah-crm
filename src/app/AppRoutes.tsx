import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { LoginPage } from '@/features/auth/LoginPage';

// Carga diferida por funcionalidad (docs/lineamientos-frontend.md §5)
const LeadsPage = lazy(() => import('@/features/leads').then((m) => ({ default: m.LeadsPage })));
const OpportunitiesPage = lazy(() =>
  import('@/features/opportunities').then((m) => ({ default: m.OpportunitiesPage })),
);
const AccountsPage = lazy(() =>
  import('@/features/accounts').then((m) => ({ default: m.AccountsPage })),
);
const AccountDetailPage = lazy(() =>
  import('@/features/accounts').then((m) => ({ default: m.AccountDetailPage })),
);
const PlatformPage = lazy(() =>
  import('@/features/platform').then((m) => ({ default: m.PlatformPage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function MyDayPlaceholder() {
  const { company, profile } = useAuth();
  return (
    <div>
      <PageHeader title="Mi día" description={`${profile?.full_name ?? ''} · ${company?.name ?? ''}`} />
      <Card className="p-8 text-center text-muted-foreground">
        Tus tareas, casos y oportunidades sin actividad llegarán aquí en la próxima entrega. Mientras tanto,
        empieza por <Link to="/leads" className="text-brand underline">tus leads</Link>.
      </Card>
    </div>
  );
}

function NotFound() {
  return (
    <div>
      <PageHeader title="Página no encontrada" />
      <Link to="/" className="text-brand underline">
        Volver a Mi día
      </Link>
    </div>
  );
}

function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const { isPlatformAdmin } = useAuth();
  return isPlatformAdmin ? children : <Navigate to="/" replace />;
}

function RequireCompanyAdmin({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  return profile?.role === 'admin' ? children : <Navigate to="/" replace />;
}

function NoCompany() {
  const { signOut, loadError, session, profile } = useAuth();
  const reason = loadError
    ? `No pudimos cargar tu sesión: ${loadError}`
    : profile
      ? 'Tu empresa está suspendida.'
      : 'Tu usuario todavía no pertenece a ninguna empresa.';
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="max-w-md p-8 text-center">
        <p className="text-foreground">{reason}</p>
        <p className="mt-2 font-mono text-xs break-all text-muted-foreground">{session?.user.id}</p>
        <button type="button" onClick={signOut} className="mt-4 text-sm text-brand underline">
          Cerrar sesión
        </button>
      </Card>
    </div>
  );
}

export function AppRoutes() {
  const { session, loading, company, isPlatformAdmin } = useAuth();

  if (loading) return <LoadingState />;
  if (!session) return <LoginPage />;
  if (!company && !isPlatformAdmin) return <NoCompany />;

  return (
    <AppShell>
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/" element={company ? <MyDayPlaceholder /> : <Navigate to="/plataforma" replace />} />
          {company && <Route path="/leads" element={<LeadsPage />} />}
          {company && <Route path="/oportunidades" element={<OpportunitiesPage />} />}
          {company && <Route path="/cuentas" element={<AccountsPage />} />}
          {company && <Route path="/cuentas/:id" element={<AccountDetailPage />} />}
          <Route
            path="/configuracion"
            element={
              <RequireCompanyAdmin>
                <SettingsPage />
              </RequireCompanyAdmin>
            }
          />
          <Route
            path="/plataforma"
            element={
              <RequirePlatformAdmin>
                <PlatformPage />
              </RequirePlatformAdmin>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
