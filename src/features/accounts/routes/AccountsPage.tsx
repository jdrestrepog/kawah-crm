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
import { ACCOUNTS_PAGE_SIZE, accountsListQuery } from '../api/accounts-api';
import { ACCOUNT_KIND_LABELS, ACCOUNT_STATUS_LABELS, ACCOUNT_STATUS_TONES } from '../account-labels';
import { AccountFormDialog } from '../components/AccountFormDialog';
import { accountFiltersSchema } from '../schemas/account-schemas';

export function AccountsPage() {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => accountFiltersSchema.parse(Object.fromEntries(params)), [params]);
  const [searchText, setSearchText] = useState(filters.q ?? '');
  const [creating, setCreating] = useState(false);

  const accounts = useQuery({ ...accountsListQuery(companyId, filters), enabled: Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: Boolean(companyId) });
  const memberName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '—';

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
    // Solo reacciona al texto escrito.
  }, [searchText]);

  const total = accounts.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / ACCOUNTS_PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Cuentas"
        description="Clientes y prospectos: negocios o personas, con sus contactos y oportunidades."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva cuenta
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Buscar cuentas"
            placeholder="Buscar por nombre, correo, teléfono o documento"
            className="pl-9"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <Select
          aria-label="Estado"
          className="md:w-48"
          value={filters.estado}
          onChange={(e) => setFilter({ estado: e.target.value === 'todos' ? undefined : e.target.value })}
        >
          <option value="todos">Todas</option>
          {Object.entries(ACCOUNT_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      {accounts.isPending ? (
        <LoadingState />
      ) : accounts.isError ? (
        <ErrorState error={accounts.error} onRetry={() => accounts.refetch()} />
      ) : accounts.data.rows.length === 0 ? (
        <EmptyState
          message={filters.q || filters.estado !== 'todos' ? 'Ninguna cuenta coincide con los filtros.' : 'Todavía no hay cuentas.'}
          action={<Button onClick={() => setCreating(true)}>Crear cuenta</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {accounts.data.rows.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/cuentas/${a.id}`}
                  className="flex flex-col gap-1 px-4 py-4 hover:bg-accent/50 md:flex-row md:items-center md:justify-between md:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-foreground">{a.name}</p>
                      <Badge tone={ACCOUNT_STATUS_TONES[a.status]}>{ACCOUNT_STATUS_LABELS[a.status]}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[ACCOUNT_KIND_LABELS[a.kind], a.city, a.phone, a.email].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="text-sm text-muted-foreground md:text-right">
                    <p>{memberName(a.owner_id)}</p>
                    <p className="tabular-nums">{a.contacts[0]?.count ?? 0} contactos</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground md:px-6">
              <span className="tabular-nums">
                {total} cuentas · página {filters.pagina} de {pages}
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

      <AccountFormDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
