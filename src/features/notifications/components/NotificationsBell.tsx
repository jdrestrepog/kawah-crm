import { useQuery } from '@tanstack/react-query';
import { Bell, CalendarClock, LifeBuoy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { internalNotificationsQuery } from '../api/notifications-api';
import { countNotifications, formatBadgeCount } from '../notifications-utils';

export function NotificationsBell() {
  const { company, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const companyId = company?.id ?? '';
  const userId = profile?.id ?? '';

  const query = useQuery({
    ...internalNotificationsQuery(companyId, userId),
    enabled: Boolean(companyId && userId),
  });

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (!company || !profile) return null;

  const total = countNotifications(query.data);
  const badge = formatBadgeCount(total);
  const overdueTasks = query.data?.overdueTasks ?? [];
  const assignedCases = query.data?.assignedCases ?? [];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notificaciones internas"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-control border border-border bg-card text-foreground hover:bg-muted cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {badge && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-state-lost px-1 text-[10px] font-bold text-white tabular-nums">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-50 rounded-card border border-border bg-card p-4">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h3 className="text-sm font-semibold text-foreground">Notificaciones</h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {total} {total === 1 ? 'pendiente' : 'pendientes'}
            </span>
          </div>

          {query.isLoading ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Cargando...</p>
          ) : query.isError ? (
            <p className="py-4 text-xs text-state-lost">
              No pudimos cargar las notificaciones.
            </p>
          ) : total === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Estás al día: sin tareas vencidas ni casos asignados pendientes.
            </p>
          ) : (
            <div className="mt-3 max-h-80 space-y-4 overflow-y-auto">
              {overdueTasks.length > 0 && (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-state-lost">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Tareas vencidas ({overdueTasks.length})
                  </p>
                  <ul className="space-y-1">
                    {overdueTasks.map((t) => (
                      <li key={t.id}>
                        <Link
                          to="/"
                          onClick={() => setOpen(false)}
                          className="block rounded-control px-2.5 py-2 text-xs hover:bg-muted"
                        >
                          <p className="font-medium text-foreground truncate">{t.title}</p>
                          <p className="text-[11px] text-muted-foreground">Venció: {t.due_date}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {assignedCases.length > 0 && (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand">
                    <LifeBuoy className="h-3.5 w-3.5" />
                    Casos asignados ({assignedCases.length})
                  </p>
                  <ul className="space-y-1">
                    {assignedCases.map((c) => (
                      <li key={c.id}>
                        <Link
                          to={`/casos/${c.id}`}
                          onClick={() => setOpen(false)}
                          className="block rounded-control px-2.5 py-2 text-xs hover:bg-muted"
                        >
                          <p className="font-medium text-foreground truncate">
                            <span className="font-mono text-muted-foreground">#{c.number}</span>{' '}
                            {c.subject}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
