import {
  ArrowLeftRight,
  BarChart3,
  Building,
  Building2,
  CircleHelp,
  KanbanSquare,
  LifeBuoy,
  KeyRound,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider';
import { NotificationsBell } from '../../features/notifications';
import { GlobalSearchBar } from '../../features/search';
import { ChangePasswordDialog } from '../../features/users';
import {
  canConfigureCompany,
  canViewReports,
  canWorkCampaigns,
  ROLE_LABELS,
} from '../../lib/permissions';
import { KawahLogo } from '../brand/KawahLogo';
import { ContextHelpButton } from './ContextHelpButton';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profile, company, isPlatformAdmin, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const navItems = [
    { to: '/', label: 'Hoy', icon: Sun, show: Boolean(company) },
    {
      to: '/leads',
      label: 'Leads',
      icon: UserPlus,
      show: Boolean(company) && profile?.role !== 'support',
    },
    {
      to: '/oportunidades',
      label: 'Oportunidades',
      icon: KanbanSquare,
      // Soporte no administra oportunidades (matriz de permisos del spec)
      show: Boolean(company) && profile?.role !== 'support',
    },
    { to: '/cuentas', label: 'Cuentas', icon: Building, show: Boolean(company) },
    { to: '/casos', label: 'Casos', icon: LifeBuoy, show: Boolean(company) },
    {
      to: '/campanas',
      label: 'Campañas',
      icon: Megaphone,
      show: Boolean(company) && (profile ? canWorkCampaigns(profile.role) : false),
    },
    {
      to: '/reportes',
      label: 'Reportes',
      icon: BarChart3,
      show: Boolean(company) && (profile ? canViewReports(profile.role) : false),
    },
    {
      to: '/datos',
      label: 'Importar / Exportar',
      icon: ArrowLeftRight,
      show: Boolean(company) && profile?.role !== 'support',
    },
    {
      to: '/configuracion',
      label: 'Configuración',
      icon: Settings,
      show: profile ? canConfigureCompany(profile.role) : false,
    },
    { to: '/plataforma', label: 'Plataforma', icon: Building2, show: isPlatformAdmin },
    { to: '/ayuda', label: '¿Cómo lo hago?', icon: CircleHelp, show: true },
  ].filter((item) => item.show);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between px-5 py-5 border-b border-sidebar-border">
        <KawahLogo tone="on-dark" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-sidebar-muted hover:text-sidebar-foreground"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {company && (
        <div className="px-5 py-3 border-b border-sidebar-border">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-sidebar-muted">
            Empresa
          </p>
          <p className="mt-0.5 text-sm font-medium truncate">{company.name}</p>
        </div>
      )}

      <nav className="flex-1 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `relative flex items-center gap-3 px-5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'text-sidebar-foreground bg-sidebar-accent before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-sidebar-brand'
                  : 'text-sidebar-muted hover:text-sidebar-foreground hover:bg-sidebar-accent/60'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-4">
        {profile && (
          <div className="mb-3 px-1">
            <p className="text-sm font-medium truncate">{profile.full_name}</p>
            <p className="text-xs text-sidebar-muted">{ROLE_LABELS[profile.role]}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setChangingPassword(true)}
          className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-sm text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground cursor-pointer"
        >
          <KeyRound className="h-4 w-4" />
          <span>Cambiar contraseña</span>
        </button>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-control px-2 py-2 text-sm text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar desktop */}
      <aside className="hidden md:block w-60 shrink-0">{sidebarContent}</aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="w-64">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Cerrar fondo"
            className="flex-1 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden flex items-center justify-between border-b border-border px-4 py-3 bg-background">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-foreground"
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>
          <KawahLogo tone="auto" />
          <div className="flex items-center gap-1">
            <ContextHelpButton />
            <NotificationsBell />
          </div>
        </header>

        <div className="hidden md:flex items-center justify-between gap-4 border-b border-border px-8 py-2.5 bg-background">
          <GlobalSearchBar />
          <div className="flex items-center gap-1">
            <ContextHelpButton />
            <NotificationsBell />
          </div>
        </div>

        <main className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
      <ChangePasswordDialog open={changingPassword} onClose={() => setChangingPassword(false)} />
    </div>
  );
}
