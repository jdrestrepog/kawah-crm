import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Field';
import { ErrorState, LoadingState } from '@/components/ui/States';
import {
  automationKeys,
  automationsQuery,
  saveAutomation,
  type AutomationKind,
} from '../api/automations-api';
import { messageTemplatesQuery } from '../api/templates-api';

const REMINDERS: { kind: AutomationKind; title: string; description: string; purpose: string }[] = [
  {
    kind: 'birthday',
    title: 'Cumpleaños de hoy',
    description:
      'Muestra en "Hoy" a quienes cumplen años y autorizaron WhatsApp publicitario, con un botón para felicitarlos.',
    purpose: 'marketing',
  },
  {
    kind: 'appointment_reminder',
    title: 'Citas de mañana por confirmar',
    description:
      'Muestra en "Hoy" las reuniones y demostraciones de mañana, con un botón para confirmarlas. Usa {fecha_cita} y {hora_cita}.',
    purpose: 'transactional',
  },
];

/** Configuración de recordatorios (F10, RF-40): encender y elegir plantilla. */
export function RemindersTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const automations = useQuery({ ...automationsQuery(companyId), enabled: Boolean(companyId) });
  const templates = useQuery({ ...messageTemplatesQuery(companyId), enabled: Boolean(companyId) });
  const save = useMutation({
    mutationFn: (v: { kind: AutomationKind; enabled: boolean; template_id: string | null }) =>
      saveAutomation(companyId, v.kind, { enabled: v.enabled, template_id: v.template_id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: automationKeys.all(companyId) });
      void queryClient.invalidateQueries({ queryKey: ['today_reminders'] });
    },
  });

  if (automations.isPending || templates.isPending) return <LoadingState />;
  if (automations.isError)
    return <ErrorState error={automations.error} onRetry={() => automations.refetch()} />;
  if (templates.isError)
    return <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Los recordatorios aparecen en la página "Hoy". No se envía nada solo: la persona revisa el
        mensaje y lo envía por WhatsApp en un clic.
      </p>
      {REMINDERS.map((r) => {
        const current = automations.data.find((a) => a.kind === r.kind);
        const enabled = current?.enabled ?? false;
        const templateId = current?.template_id ?? null;
        const options = templates.data.filter(
          (t) => t.channel === 'whatsapp' && t.active && t.purpose === r.purpose,
        );
        return (
          <Card key={r.kind} className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-foreground">{r.title}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{r.description}</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand"
                  checked={enabled}
                  disabled={save.isPending}
                  onChange={(e) =>
                    save.mutate({
                      kind: r.kind,
                      enabled: e.target.checked,
                      template_id: templateId,
                    })
                  }
                />
                Encendido
              </label>
            </div>
            <div className="max-w-sm">
              <Select
                aria-label={`Plantilla para ${r.title}`}
                value={templateId ?? ''}
                disabled={save.isPending}
                onChange={(e) =>
                  save.mutate({ kind: r.kind, enabled, template_id: e.target.value || null })
                }
              >
                <option value="">Sin plantilla (mensaje libre)</option>
                {options.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                {r.purpose === 'marketing'
                  ? 'Solo plantillas publicitarias: el cumpleaños es publicidad y requiere autorización.'
                  : 'Solo plantillas transaccionales.'}
              </p>
            </div>
          </Card>
        );
      })}
      {save.isError && (
        <p role="alert" className="text-sm text-state-lost">
          {save.error.message}
        </p>
      )}
    </div>
  );
}
