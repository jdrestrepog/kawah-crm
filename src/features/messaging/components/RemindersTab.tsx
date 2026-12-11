import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { ErrorState, LoadingState } from '@/components/ui/States';
import {
  automationKeys,
  automationsQuery,
  numberParam,
  openStagesQuery,
  saveAutomation,
  stringParam,
  type Automation,
  type AutomationKind,
} from '../api/automations-api';
import { messageTemplatesQuery } from '../api/templates-api';

interface NumberField {
  key: string;
  label: string;
  fallback: number;
  max: number;
}

interface ReminderConfig {
  kind: AutomationKind;
  title: string;
  description: string;
  purpose: 'marketing' | 'transactional';
  numbers: NumberField[];
  stage?: boolean;
}

const REMINDERS: ReminderConfig[] = [
  {
    kind: 'lead_no_contact',
    title: 'Leads esperando primer contacto',
    description:
      'Avisa en "Hoy" al responsable, y en Equipo al gerente y al asistente, cuando un lead entrante sigue sin contacto.',
    purpose: 'transactional',
    numbers: [{ key: 'minutes', label: 'Minutos hábiles de espera', fallback: 30, max: 1440 }],
  },
  {
    kind: 'appointment_reminder',
    title: 'Citas de mañana por confirmar',
    description:
      'Reuniones y demostraciones de mañana, con un botón para confirmarlas. Usa {fecha_cita} y {hora_cita}.',
    purpose: 'transactional',
    numbers: [],
  },
  {
    kind: 'quote_no_reply',
    title: 'Propuestas sin respuesta',
    description: 'Oportunidades en la etapa de propuesta que llevan varios días sin actividad.',
    purpose: 'transactional',
    numbers: [{ key: 'days', label: 'Días sin actividad', fallback: 3, max: 60 }],
    stage: true,
  },
  {
    kind: 'welcome',
    title: 'Bienvenida a clientes nuevos',
    description: 'Oportunidades ganadas a las que todavía no se les ha escrito por WhatsApp.',
    purpose: 'transactional',
    numbers: [{ key: 'days', label: 'Mostrar durante (días)', fallback: 7, max: 30 }],
  },
  {
    kind: 'repurchase',
    title: 'Recompras programadas',
    description:
      'Las que programan los vendedores para cada cliente. Aparecen en "Hoy" el día elegido. Usa {producto}.',
    purpose: 'marketing',
    numbers: [],
  },
  {
    kind: 'recommendation',
    title: 'Recomendaciones programadas',
    description: 'Igual que la recompra, para sugerir otro producto o servicio. Usa {producto}.',
    purpose: 'marketing',
    numbers: [],
  },
  {
    kind: 'birthday',
    title: 'Cumpleaños de hoy',
    description: 'Quienes cumplen años hoy y autorizaron WhatsApp publicitario.',
    purpose: 'marketing',
    numbers: [],
  },
];

type Params = Record<string, string | number | null>;

function paramsOf(a: Automation | undefined): Params {
  const raw = a?.params;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Params = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' || typeof v === 'number' || v === null) out[k] = v;
  }
  return out;
}

/** Configuración de recordatorios de "Hoy" (F10, RF-40, RF-41). */
export function RemindersTab({ companyId }: { companyId: string }) {
  const queryClient = useQueryClient();
  const enabled = Boolean(companyId);
  const automations = useQuery({ ...automationsQuery(companyId), enabled });
  const templates = useQuery({ ...messageTemplatesQuery(companyId), enabled });
  const stages = useQuery({ ...openStagesQuery(companyId), enabled });
  const save = useMutation({
    mutationFn: (v: {
      kind: AutomationKind;
      enabled: boolean;
      template_id: string | null;
      params: Params;
    }) =>
      saveAutomation(companyId, v.kind, {
        enabled: v.enabled,
        template_id: v.template_id,
        params: v.params,
      }),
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
        const isOn = current?.enabled ?? false;
        const templateId = current?.template_id ?? null;
        const params = paramsOf(current);
        const update = (
          patch: Partial<{ enabled: boolean; template_id: string | null; params: Params }>,
        ) =>
          save.mutate({
            kind: r.kind,
            enabled: patch.enabled ?? isOn,
            template_id: patch.template_id !== undefined ? patch.template_id : templateId,
            params: patch.params ?? params,
          });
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
                  checked={isOn}
                  disabled={save.isPending}
                  onChange={(e) => update({ enabled: e.target.checked })}
                />
                Encendido
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Select
                  aria-label={`Plantilla para ${r.title}`}
                  value={templateId ?? ''}
                  disabled={save.isPending}
                  onChange={(e) => update({ template_id: e.target.value || null })}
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
                    ? 'Plantillas publicitarias: requiere autorización.'
                    : 'Plantillas transaccionales.'}
                </p>
              </div>
              {r.stage && (
                <Select
                  aria-label="Etapa de propuesta"
                  value={stringParam(current?.params, 'stage_id') ?? ''}
                  disabled={save.isPending}
                  onChange={(e) =>
                    update({ params: { ...params, stage_id: e.target.value || null } })
                  }
                >
                  <option value="">Elige la etapa de propuesta</option>
                  {(stages.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
              {r.numbers.map((n) => (
                <label key={n.key} className="text-xs text-muted-foreground">
                  {n.label}
                  <Input
                    key={`${n.key}-${numberParam(current?.params, n.key, n.fallback)}`}
                    className="mt-1"
                    inputMode="numeric"
                    defaultValue={numberParam(current?.params, n.key, n.fallback)}
                    disabled={save.isPending}
                    onBlur={(e) => {
                      const value = Number(e.target.value);
                      if (Number.isInteger(value) && value >= 1 && value <= n.max) {
                        update({ params: { ...params, [n.key]: value } });
                      } else {
                        e.target.value = String(numberParam(current?.params, n.key, n.fallback));
                      }
                    }}
                  />
                </label>
              ))}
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
