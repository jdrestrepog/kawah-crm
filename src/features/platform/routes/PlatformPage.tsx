import { invitationUrl } from '@/features/users';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui/States';
import { formatBogotaDate } from '@/lib/format';
import { companiesDirectoryQuery, platformKeys, setCompanyStatus } from '../api/platform-api';
import { CreateCompanyDialog } from '../components/CreateCompanyDialog';
import { SupportAccessPanel } from '../components/SupportAccessPanel';

type CompanyRow = { id: string; name: string; status: 'active' | 'suspended' };

export function PlatformPage() {
  const queryClient = useQueryClient();
  const companies = useQuery(companiesDirectoryQuery());
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [toggling, setToggling] = useState<CompanyRow | null>(null);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'suspended' }) =>
      setCompanyStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: platformKeys.companies() }),
  });

  async function confirmToggle() {
    if (!toggling) return;
    await statusMutation.mutateAsync({
      id: toggling.id,
      status: toggling.status === 'active' ? 'suspended' : 'active',
    });
    setToggling(null);
  }

  return (
    <div>
      <PageHeader
        title="Plataforma"
        description="Empresas que usan Kawah CRM. Aquí ves sus datos de cuenta, no sus registros."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva empresa
          </Button>
        }
      />

      {notice && (
        <div
          role="status"
          className="mb-4 rounded-control border border-border bg-card px-4 py-3 text-sm break-words text-foreground"
        >
          {notice}
        </div>
      )}

      {companies.isPending ? (
        <LoadingState />
      ) : companies.isError ? (
        <ErrorState error={companies.error} onRetry={() => companies.refetch()} />
      ) : companies.data.length === 0 ? (
        <EmptyState
          message="Aún no hay empresas."
          action={<Button onClick={() => setCreating(true)}>Crear empresa</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {companies.data.map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-foreground">{c.name}</p>
                    {c.is_internal && <Badge tone="brand">Interna</Badge>}
                    <Badge tone={c.status === 'active' ? 'won' : 'lost'}>
                      {c.status === 'active' ? 'Activa' : 'Suspendida'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {c.nit ? <span className="font-mono">NIT {c.nit}</span> : 'Sin NIT'} · Alta{' '}
                    {formatBogotaDate(c.created_at)}
                  </p>
                </div>
                {!c.is_internal && (
                  <Button
                    size="sm"
                    variant={c.status === 'active' ? 'destructive' : 'secondary'}
                    onClick={() => setToggling(c)}
                  >
                    {c.status === 'active' ? 'Suspender' : 'Reactivar'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(companies.data?.length ?? 0) > 0 && <SupportAccessPanel companies={companies.data ?? []} />}

      <CreateCompanyDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={({ name, email, linked, token }) =>
          setNotice(
            linked
              ? `${name} quedó creada y ${email} ya es su administrador.`
              : token
                ? `${name} quedó creada. Envíale a ${email} este enlace para que cree su contraseña (vence en 14 días): ${invitationUrl(window.location.origin, token)}`
                : `${name} quedó creada. Crea un enlace nuevo para ${email} desde sus invitaciones.`,
          )
        }
      />

      <Dialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        title={
          toggling?.status === 'active'
            ? `Suspender ${toggling?.name}`
            : `Reactivar ${toggling?.name ?? ''}`
        }
        description={
          toggling?.status === 'active'
            ? 'Sus usuarios pierden el acceso hasta que la reactives. No se borra ningún dato.'
            : 'Sus usuarios recuperan el acceso de inmediato.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setToggling(null)}>
              Cancelar
            </Button>
            <Button
              variant={toggling?.status === 'active' ? 'destructive-solid' : 'primary'}
              disabled={statusMutation.isPending}
              onClick={confirmToggle}
            >
              {toggling?.status === 'active' ? 'Suspender' : 'Reactivar'}
            </Button>
          </>
        }
      >
        {statusMutation.isError && (
          <p role="alert" className="text-sm text-state-lost">
            {statusMutation.error instanceof Error
              ? statusMutation.error.message
              : 'No se pudo cambiar el estado.'}
          </p>
        )}
      </Dialog>
    </div>
  );
}
