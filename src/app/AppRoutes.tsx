import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { LoginPage } from '@/features/auth/LoginPage';
import { canViewReports, canWorkCampaigns } from '@/lib/permissions';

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
const CasesPage = lazy(() => import('@/features/cases').then((m) => ({ default: m.CasesPage })));
const CaseDetailPage = lazy(() =>
  import('@/features/cases').then((m) => ({ default: m.CaseDetailPage })),
);
const ReportsPage = lazy(() =>
  import('@/features/reports').then((m) => ({ default: m.ReportsPage })),
);
const DataTransferPage = lazy(() =>
  import('@/features/data-transfer').then((m) => ({ default: m.DataTransferPage })),
);
const MyDayPage = lazy(() => import('@/features/my-day').then((m) => ({ default: m.MyDayPage })));
const PlatformPage = lazy(() =>
  import('@/features/platform').then((m) => ({ default: m.PlatformPage })),
);
const CampaignsPage = lazy(() =>
  import('@/features/campaigns').then((m) => ({ default: m.CampaignsPage })),
);
const CampaignDetailPage = lazy(() =>
  import('@/features/campaigns').then((m) => ({ default: m.CampaignDetailPage })),
);
const CampaignQueuePage = lazy(() =>
  import('@/features/campaigns').then((m) => ({ default: m.CampaignQueuePage })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/users').then((m) => ({ default: m.ResetPasswordPage })),
);
const AcceptInvitationPage = lazy(() =>
  import('@/features/users').then((m) => ({ default: m.AcceptInvitationPage })),
);
const PublicLeadFormPage = lazy(() =>
  import('@/features/lead-forms').then((m) => ({ default: m.PublicLeadFormPage })),
);
const HelpHomePage = lazy(() =>
  import('@/features/help').then((m) => ({ default: m.HelpHomePage })),
);
const HelpForScreenPage = lazy(() =>
  import('@/features/help').then((m) => ({ default: m.HelpForScreenPage })),
);
const HelpArticlePage = lazy(() =>
  import('@/features/help').then((m) => ({ default: m.HelpArticlePage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings').then((m) => ({ default: m.SettingsPage })),
);

function NotFound() {
  return (
    <div>
      <PageHeader title="Página no encontrada" />
      <Link to="/" className="text-brand underline">
        Volver a Hoy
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

function RequireReportsAccess({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  return profile && canViewReports(profile.role) ? children : <Navigate to="/" replace />;
}

function RequireCampaignsAccess({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  return profile && canWorkCampaigns(profile.role) ? children : <Navigate to="/" replace />;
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
  const location = useLocation();

  // Formulario web de leads (RF-48): público, sin sesión ni menú.
  // Aceptar una invitación (RF-20a): público, con o sin sesión.
  // Restablecer contraseña con el enlace del administrador: público.
  if (location.pathname.startsWith('/restablecer/')) {
    return (
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/restablecer/:token" element={<ResetPasswordPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (location.pathname.startsWith('/invitacion/')) {
    return (
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/invitacion/:token" element={<AcceptInvitationPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (location.pathname.startsWith('/f/')) {
    return (
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="/f/:slug" element={<PublicLeadFormPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (loading) return <LoadingState />;
  if (!session) return <LoginPage />;
  if (!company && !isPlatformAdmin) return <NoCompany />;

  return (
    <AppShell>
      <ErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<LoadingState />}>
          <Routes>
            <Route
              path="/"
              element={company ? <MyDayPage /> : <Navigate to="/plataforma" replace />}
            />
            <Route path="/mi-dia" element={<Navigate to="/" replace />} />
            {company && <Route path="/leads" element={<LeadsPage />} />}
            {company && <Route path="/oportunidades" element={<OpportunitiesPage />} />}
            {company && <Route path="/cuentas" element={<AccountsPage />} />}
            {company && <Route path="/cuentas/:id" element={<AccountDetailPage />} />}
            {company && <Route path="/casos" element={<CasesPage />} />}
            {company && <Route path="/casos/:id" element={<CaseDetailPage />} />}
            {company && (
              <Route
                path="/reportes"
                element={
                  <RequireReportsAccess>
                    <ReportsPage />
                  </RequireReportsAccess>
                }
              />
            )}
            {company && (
              <Route
                path="/campanas"
                element={
                  <RequireCampaignsAccess>
                    <CampaignsPage />
                  </RequireCampaignsAccess>
                }
              />
            )}
            {company && (
              <Route
                path="/campanas/:id"
                element={
                  <RequireCampaignsAccess>
                    <CampaignDetailPage />
                  </RequireCampaignsAccess>
                }
              />
            )}
            {company && (
              <Route
                path="/campanas/:id/cola"
                element={
                  <RequireCampaignsAccess>
                    <CampaignQueuePage />
                  </RequireCampaignsAccess>
                }
              />
            )}
            {company && <Route path="/datos" element={<DataTransferPage />} />}
            <Route path="/ayuda" element={<HelpHomePage />} />
            <Route path="/ayuda/para" element={<HelpForScreenPage />} />
            <Route path="/ayuda/:slug" element={<HelpArticlePage />} />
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
      </ErrorBoundary>
    </AppShell>
  );
}
