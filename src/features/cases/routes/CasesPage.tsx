import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { membersQuery } from '@/features/users';
import { timeAgo } from '@/lib/dates';
import { canManageCases } from '@/lib/permissions';
import { CASES_PAGE_SIZE, casesListQuery } from '../api/cases-api';
import {
  CASE_PRIORITY_LABELS,
  CASE_PRIORITY_TONES,
  CASE_STATUS_LABELS,
  CASE_STATUS_TONES,
  CASE_TYPE_LABELS,
  SOURCE_SYSTEM_LABELS,
} from '../case-labels';
import { CaseFormDialog } from '../components/CaseFormDialog';
import { caseFiltersSchema } from '../schemas/case-schemas';

export function CasesPage() {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const userId = profile?.id ?? '';
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => caseFiltersSchema.parse(Object.fromEntries(params)), [params]);
  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [creating, setCreating] = useState(false);
  const canManage = profile ? canManageCases(profile.role) : false;

  const cases = useQuery({ ...casesListQuery(companyId, userId, filters), enabled: Boolean(companyId && userId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const memberName = (id: string | null) => (id ? members.data?.find((m) => m.id === id)?.full_name ?? '—' : 'Sin asignar');

  function setFilter(next: Record<string, string | undefined>) {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (!v) merged.delete(k);
      else merged.set(k, v);
    }
    if (!('pagina' in next)) merged.delete('pagina');
    setParams(merged, { replace: true });
  }

  useEffect(() => {
    const h = setTimeout(() => {
      if ((filters.q ?? '') !== searchText.trim()) setFilter({ q: searchText.trim() || undefined });
    }, 300);
    return () => clearTimeout(h);
  }, [searchText]); // Solo reacciona al texto escrito.

  const total = cases.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / CASES_PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Casos"
        description="Solicitudes de soporte, consultas e incidentes de tus clientes."
        actions={
          canManage && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nuevo caso
            </Button>
          )
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-[1fr_12rem_10rem_12rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Buscar casos" placeholder="Buscar por asunto o número (#12)" className="pl-9" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        </div>
        <Select aria-label="Estado" value={filters.estado} onChange={(e) => setFilter({ estado: e.target.value === 'abiertos' ? undefined : e.target.value })}>
          <option value="abiertos">Abiertos</option>
          {Object.entries(CASE_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
          <option value="todos">Todos</option>
        </Select>
        <Select aria-label="Prioridad" value={filters.prioridad ?? ''} onChange={(e) => setFilter({ prioridad: e.target.value || undefined })}>
          <option value="">Toda prioridad</option>
          {Object.entries(CASE_PRIORITY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select aria-label="Responsable" value={filters.responsable ?? ''} onChange={(e) => setFilter({ responsable: e.target.value || undefined })}>
          <option value="">Todos los responsables</option>
          <option value="yo">Asignados a mí</option>
          <option value="sin">Sin asignar</option>
          {(members.data ?? [])
            .filter((m) => m.role !== 'sales')
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
        </Select>
      </div>

      {cases.isPending ? (
        <LoadingState />
      ) : cases.isError ? (
        <ErrorState error={cases.error} onRetry={() => cases.refetch()} />
      ) : cases.data.rows.length === 0 ? (
        <EmptyState
          message={filters.estado === 'abiertos' && !filters.q ? 'No hay casos abiertos.' : 'Ningún caso coincide con los filtros.'}
          action={canManage ? <Button onClick={() => setCreating(true)}>Crear caso</Button> : undefined}
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {cases.data.rows.map((c) => (
              <li key={c.id}>
                <Link to={`/casos/${c.id}`} className="flex flex-col gap-2 px-4 py-4 hover:bg-accent/50 md:flex-row md:items-center md:justify-between md:px-6">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      <span className="mr-2 font-mono text-sm text-muted-foreground">#{c.number}</span>
                      {c.subject}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[c.accounts?.name, CASE_TYPE_LABELS[c.type], c.source_system && SOURCE_SYSTEM_LABELS[c.source_system], memberName(c.assigned_to), `abierto ${timeAgo(c.opened_at)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {c.priority !== 'normal' && <Badge tone={CASE_PRIORITY_TONES[c.priority]}>{CASE_PRIORITY_LABELS[c.priority]}</Badge>}
                    <Badge tone={CASE_STATUS_TONES[c.status]}>{CASE_STATUS_LABELS[c.status]}</Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground md:px-6">
              <span className="tabular-nums">
                {total} casos · página {filters.pagina} de {pages}
              </span>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" aria-label="Página anterior" disabled={filters.pagina <= 1} onClick={() => setFilter({ pagina: String(filters.pagina - 1) })}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" aria-label="Página siguiente" disabled={filters.pagina >= pages} onClick={() => setFilter({ pagina: String(filters.pagina + 1) })}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {canManage && <CaseFormDialog open={creating} onClose={() => setCreating(false)} />}
    </div>
  );
}
