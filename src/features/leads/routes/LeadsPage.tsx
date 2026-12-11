import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Mail, MessageSquarePlus, Pencil, Phone, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { ConsentControl, WhatsAppAssistButton } from '@/features/messaging';
import { TagList } from '@/features/tags';
import { membersQuery } from '@/features/users';
import type { LeadStatus } from '@/lib/db';
import { formatBogotaDate } from '@/lib/format';
import { LEADS_PAGE_SIZE, leadsListQuery, type LeadRow } from '../api/leads-api';
import { ConvertLeadDialog } from '../components/ConvertLeadDialog';
import { DiscardLeadDialog } from '../components/DiscardLeadDialog';
import { LeadActivityDialog } from '../components/LeadActivityDialog';
import { LeadFormDialog } from '../components/LeadFormDialog';
import { useLeadMutations } from '../hooks/useLeadMutations';
import {
  LEAD_QUICK_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONES,
  isLeadClosed,
  leadSourceLabel,
} from '../lead-status';
import { leadFiltersSchema, type LeadFilters } from '../schemas/lead-schemas';

const STATUS_FILTERS: { value: LeadFilters['estado']; label: string }[] = [
  { value: 'abiertos', label: 'Abiertos' },
  ...LEAD_QUICK_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS_LABELS[s] })),
  { value: 'converted', label: 'Convertidos' },
  { value: 'discarded', label: 'Descartados' },
  { value: 'todos', label: 'Todos' },
];

function displayName(lead: LeadRow) {
  return `${lead.first_name} ${lead.last_name ?? ''}`.trim();
}

export function LeadsPage() {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => leadFiltersSchema.parse(Object.fromEntries(params)), [params]);

  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [editing, setEditing] = useState<LeadRow | null | undefined>(undefined);
  const [discarding, setDiscarding] = useState<LeadRow | null>(null);
  const [converting, setConverting] = useState<LeadRow | null>(null);
  const [following, setFollowing] = useState<LeadRow | null>(null);

  const leads = useQuery({ ...leadsListQuery(companyId, filters), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const { changeStatus } = useLeadMutations();
  const memberName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '—';
  const canFilterByOwner = profile?.role === 'admin' || profile?.role === 'manager';

  function setFilter(next: Partial<Record<'estado' | 'responsable' | 'q' | 'pagina', string | undefined>>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === '') merged.delete(key);
      else merged.set(key, value);
    }
    if (!('pagina' in next)) merged.delete('pagina');
    setParams(merged, { replace: true });
  }

  // Búsqueda con debounce de 300 ms
  useEffect(() => {
    const handle = setTimeout(() => {
      if ((filters.q ?? '') !== searchText.trim()) setFilter({ q: searchText.trim() || undefined });
    }, 300);
    return () => clearTimeout(handle);
    // Solo reacciona al texto escrito; setFilter cambia en cada render.
  }, [searchText]);

  function onStatusAction(lead: LeadRow, value: string) {
    if (value === 'discard') setDiscarding(lead);
    else if (value === 'convert') setConverting(lead);
    else changeStatus.mutate({ id: lead.id, status: value as LeadStatus });
  }

  const total = leads.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Prospectos por calificar. Al calificarlos, conviértelos en cliente."
        actions={
          <Button onClick={() => setEditing(null)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuevo lead
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Buscar leads"
            placeholder="Buscar por nombre, negocio, teléfono o correo"
            className="pl-9"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <Select
          aria-label="Estado"
          className="md:w-52"
          value={filters.estado}
          onChange={(e) => setFilter({ estado: e.target.value === 'abiertos' ? undefined : e.target.value })}
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
        {canFilterByOwner && (
          <Select
            aria-label="Responsable"
            className="md:w-52"
            value={filters.responsable ?? ''}
            onChange={(e) => setFilter({ responsable: e.target.value || undefined })}
          >
            <option value="">Todos los responsables</option>
            {(members.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {leads.isPending ? (
        <LoadingState />
      ) : leads.isError ? (
        <ErrorState error={leads.error} onRetry={() => leads.refetch()} />
      ) : leads.data.rows.length === 0 ? (
        <EmptyState
          message={filters.q || filters.estado !== 'abiertos' ? 'Ningún lead coincide con los filtros.' : 'Todavía no tienes leads abiertos.'}
          action={<Button onClick={() => setEditing(null)}>Crear el primero</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {leads.data.rows.map((lead) => (
              <li key={lead.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6 md:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-foreground">{displayName(lead)}</p>
                    {lead.business_name && (
                      <span className="truncate text-sm text-muted-foreground">· {lead.business_name}</span>
                    )}
                    {lead.is_inbound && <Badge tone="brand">Entrante</Badge>}
                    <TagList tags={lead.tags} />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {lead.phone && (
                      <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1 hover:text-brand">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {lead.phone}
                      </a>
                    )}
                    {lead.email && (
                      <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1 hover:text-brand">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {lead.email}
                      </a>
                    )}
                    <span>{leadSourceLabel(lead.source)}</span>
                    <span>{formatBogotaDate(lead.created_at)}</span>
                    <span>{memberName(lead.owner_id)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isLeadClosed(lead.status) ? (
                    <Badge tone={LEAD_STATUS_TONES[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
                  ) : (
                    <Select
                      aria-label={`Estado de ${displayName(lead)}`}
                      className="h-9 w-full text-sm md:w-52"
                      value={lead.status}
                      disabled={changeStatus.isPending}
                      onChange={(e) => onStatusAction(lead, e.target.value)}
                    >
                      {LEAD_QUICK_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {LEAD_STATUS_LABELS[s]}
                        </option>
                      ))}
                      <option value="convert">Convertir en cliente…</option>
                      <option value="discard">Descartar…</option>
                    </Select>
                  )}
                  {!isLeadClosed(lead.status) && (
                    <>
                      <WhatsAppAssistButton
                        target={{
                          firstName: lead.first_name,
                          lastName: lead.last_name,
                          phone: lead.phone,
                          parent: { kind: 'lead', id: lead.id },
                        }}
                      />
                      <ConsentControl subject={{ type: 'lead', id: lead.id }} name={displayName(lead)} />
                    </>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => setFollowing(lead)}>
                    <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                    Seguimiento
                  </Button>
                  {!isLeadClosed(lead.status) && (
                    <Button variant="ghost" size="sm" aria-label={`Editar ${displayName(lead)}`} onClick={() => setEditing(lead)}>
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground md:px-6">
              <span className="tabular-nums">
                {total} leads · página {filters.pagina} de {pages}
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

      <LeadFormDialog open={editing !== undefined} lead={editing} onClose={() => setEditing(undefined)} />
      <DiscardLeadDialog lead={discarding} onClose={() => setDiscarding(null)} />
      <ConvertLeadDialog lead={converting} onClose={() => setConverting(null)} />
      <LeadActivityDialog lead={following} onClose={() => setFollowing(null)} />
    </div>
  );
}
