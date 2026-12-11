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
import {
  companiesDirectoryQuery,
  pendingAdminInvitationsQuery,
  platformKeys,
  renewAdminInvitation,
  setCompanyStatus,
} from '../api/platform-api';
import { AdminLinkDialog, type AdminLink } from '../components/AdminLinkDialog';
import { CreateCompanyDialog } from '../components/CreateCompanyDialog';
import { SupportAccessPanel } from '../components/SupportAccessPanel';

type CompanyRow = { id: string; name: string; status: 'active' | 'suspended' };

export function PlatformPage() {
  const queryClient = useQueryClient();
  const companies = useQuery(companiesDirectoryQuery());
  const pendingAdmins = useQuery(pendingAdminInvitationsQuery());
  const [link, setLink] = useState<AdminLink | null>(null);
  const linkMutation = useMutation({
    mutationFn: async (input: {
      invitationId: string;
      companyName: string;
      adminName: string;
      email: string;
    }) => ({
      companyName: input.companyName,
      adminName: input.adminName,
      email: input.email,
      url: invitationUrl(window.location.origin, await renewAdminInvitation(input.invitationId)),
    }),
    onSuccess: (result) => {
      setLink(result);
      void queryClient.invalidateQueries({ queryKey: platformKeys.all });
    },
  });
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
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const pending = pendingAdmins.data?.find((p) => p.company_id === c.id);
                    if (!pending) return null;
                    return (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={linkMutation.isPending}
                        title={`El administrador (${pending.email}) todavía no ha entrado`}
                        onClick={() =>
                          linkMutation.mutate({
                            invitationId: pending.id,
                            companyName: c.name,
                            adminName: pending.full_name,
                            email: pending.email,
                          })
                        }
                      >
                        Enlace del administrador
                      </Button>
                    );
                  })()}
                  {!c.is_internal && (
                    <Button
                      size="sm"
                      variant={c.status === 'active' ? 'destructive' : 'secondary'}
                      onClick={() => setToggling(c)}
                    >
                      {c.status === 'active' ? 'Suspender' : 'Reactivar'}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(companies.data?.length ?? 0) > 0 && <SupportAccessPanel companies={companies.data ?? []} />}

      <AdminLinkDialog link={link} onClose={() => setLink(null)} />
      {linkMutation.isError && (
        <p role="alert" className="mt-2 text-sm text-state-lost">
          {linkMutation.error.message}
        </p>
      )}

      <CreateCompanyDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={({ name, email, adminName, linked, token }) => {
          if (token) {
            setNotice(null);
            setLink({
              companyName: name,
              adminName,
              email,
              url: invitationUrl(window.location.origin, token),
            });
            void queryClient.invalidateQueries({ queryKey: platformKeys.all });
            return;
          }
          setNotice(
            linked
              ? `${name} quedó creada y ${email} ya es su administrador.`
              : `${name} quedó creada. Usa "Enlace del administrador" para darle acceso.`,
          );
        }}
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
