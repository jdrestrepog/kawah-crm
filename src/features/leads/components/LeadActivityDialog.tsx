import { Dialog } from '@/components/ui/Dialog';
import { ActivityPanel } from '@/features/activities';
import { useAuth } from '@/features/auth/AuthProvider';
import { TaskPanel } from '@/features/tasks';
import { leadKeys, type LeadRow } from '../api/leads-api';

/** Seguimiento de un lead: registrar contacto (llamada, WhatsApp…) y agendar el siguiente paso. */
export function LeadActivityDialog({ lead, onClose }: { lead: LeadRow | null; onClose: () => void }) {
  const { company } = useAuth();
  const name = lead ? `${lead.first_name} ${lead.last_name ?? ''}`.trim() : '';
  return (
    <Dialog
      open={Boolean(lead)}
      onClose={onClose}
      variant="sheet"
      title={name}
      description={lead?.business_name ?? undefined}
    >
      {lead && (
        <div className="space-y-6">
          <section>
            <h3 className="mb-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Próximo paso</h3>
            <TaskPanel parent={{ kind: 'lead', id: lead.id }} suggestedTitle={`Llamar a ${lead.first_name}`} />
          </section>
          <section>
            <h3 className="mb-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Actividad</h3>
            <ActivityPanel parent={{ kind: 'lead', id: lead.id }} invalidateKeys={[leadKeys.lists(company?.id ?? '')]} />
          </section>
        </div>
      )}
    </Dialog>
  );
}
