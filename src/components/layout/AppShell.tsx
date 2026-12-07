import { LogOut, Menu, Settings, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider';
import { canConfigureCompany, ROLE_LABELS } from '../../lib/permissions';
import { BrandMark } from '../ui/BrandMark';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profile, company, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Mi día', icon: Sun, show: true },
    {
      to: '/configuracion',
      label: 'Configuración',
      icon: Settings,
      show: profile ? canConfigureCompany(profile.role) : false,
    },
  ].filter((item) => item.show);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-ink text-[#F2F2F4]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#333438]">
        <BrandMark variant="dark" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-[#A1A1A6] hover:text-white"
          aria-label="Cerrar menú"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {company && (
        <div className="px-5 py-3 border-b border-[#333438]">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[#A1A1A6]">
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
                  ? 'text-white bg-[#242528] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-brand-dark'
                  : 'text-[#A1A1A6] hover:text-white hover:bg-[#242528]/60'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#333438] p-4">
        {profile && (
          <div className="mb-3 px-1">
            <p className="text-sm font-medium truncate">{profile.full_name}</p>
            <p className="text-xs text-[#A1A1A6]">
              {ROLE_LABELS[profile.role]}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-[#A1A1A6] hover:bg-[#242528] hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-bg">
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
        <header className="md:hidden flex items-center justify-between border-b border-border px-4 py-3 bg-bg">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-ink"
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandMark variant="light" />
          <div className="w-5" />
        </header>

        <main className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
