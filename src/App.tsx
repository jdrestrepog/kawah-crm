import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { LoginPage } from './features/auth/LoginPage';
import { SettingsPage } from './features/settings/SettingsPage';

const queryClient = new QueryClient();

function MyDayPlaceholder() {
  const { company, profile } = useAuth();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-foreground">Mi día</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {profile?.full_name} · {company?.name}
        </p>
      </div>
      <div className="rounded-card border border-border bg-card p-8 text-center">
        <p className="text-muted-foreground">
          Base multiempresa y permisos listos. Las tareas, leads y oportunidades
          llegarán en las siguientes entregas.
        </p>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        Cargando...
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<MyDayPlaceholder />} />
        <Route path="/configuracion" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
