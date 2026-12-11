import { useQuery } from '@tanstack/react-query';
import { HELP_LINKS } from '@/lib/help-links';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Check,
  FileClock,
  Gift,
  Handshake,
  Lightbulb,
  Phone,
  Repeat,
  Timer,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/AuthProvider';
import { WhatsAppAssistButton, type WhatsAppTarget } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { todayInBogota } from '@/lib/dates';
import { todayRemindersQuery, type ReminderScope, type TodayReminder } from '../api/reminders-api';
import {
  BLOCK_REASON_LABELS,
  formatAppointmentDate,
  formatAppointmentTime,
  formatWaiting,
  sortReminders,
} from '../reminder-utils';

type Kind = TodayReminder['kind'];

interface KindConfig {
  title: string;
  icon: LucideIcon;
  action: string;
  detail: (r: TodayReminder) => string;
  urgent?: boolean;
}

/** Producto u oferta y, si se pasó la fecha, desde cuándo está pendiente. */
function followupDetail(r: TodayReminder): string {
  const overdue = r.appointment_date && r.appointment_date < todayInBogota();
  return [r.detail, overdue ? `Pendiente desde ${formatAppointmentDate(r.appointment_date)}` : null]
    .filter(Boolean)
    .join(' · ');
}

const FOLLOWUP_KINDS: Kind[] = ['repurchase', 'recommendation'];

/** Orden de las secciones: lo más urgente para vender, primero. */
const KINDS: [Kind, KindConfig][] = [
  [
    'lead_no_contact',
    {
      title: 'Leads esperando primer contacto',
      icon: Timer,
      action: 'Escribir',
      urgent: true,
      detail: (r) =>
        [r.detail, `Esperando ${formatWaiting(r.waiting_minutes) ?? ''} hábiles`]
          .filter(Boolean)
          .join(' · '),
    },
  ],
  [
    'appointment_reminder',
    {
      title: 'Citas de mañana por confirmar',
      icon: CalendarCheck,
      action: 'Confirmar',
      detail: (r) =>
        [r.detail, formatAppointmentTime(r.appointment_time)].filter(Boolean).join(' · '),
    },
  ],
  [
    'quote_no_reply',
    {
      title: 'Propuestas sin respuesta',
      icon: FileClock,
      action: 'Hacer seguimiento',
      detail: (r) => r.detail ?? '',
    },
  ],
  [
    'welcome',
    {
      title: 'Clientes nuevos por dar la bienvenida',
      icon: Handshake,
      action: 'Dar la bienvenida',
      detail: (r) => (r.detail ? `Ganó: ${r.detail}` : ''),
    },
  ],
  [
    'repurchase',
    {
      title: 'Recompras de hoy',
      icon: Repeat,
      action: 'Escribir',
      detail: (r) => followupDetail(r),
    },
  ],
  [
    'recommendation',
    {
      title: 'Recomendaciones de hoy',
      icon: Lightbulb,
      action: 'Recomendar',
      detail: (r) => followupDetail(r),
    },
  ],
  [
    'birthday',
    {
      title: 'Cumpleaños de hoy',
      icon: Gift,
      action: 'Felicitar',
      detail: () => 'Cumple años hoy',
    },
  ],
];

/** Registro al que se liga el WhatsApp: oportunidad, lead o cuenta. */
function parentOf(r: TodayReminder): WhatsAppTarget['parent'] | null {
  if (r.opportunity_id && (r.kind === 'quote_no_reply' || r.kind === 'welcome')) {
    return { kind: 'opportunity', id: r.opportunity_id };
  }
  if (r.lead_id) return { kind: 'lead', id: r.lead_id };
  if (r.account_id) return { kind: 'account', id: r.account_id };
  return null;
}

function rowKey(r: TodayReminder): string {
  return [r.kind, r.task_id ?? r.opportunity_id ?? r.lead_id ?? r.contact_id].join('-');
}

function ReminderRow({
  reminder,
  config,
  ownerName,
}: {
  reminder: TodayReminder;
  config: KindConfig;
  ownerName: string | null;
}) {
  // Sin permiso sobre el lead o la cuenta, la persona llega sin nombre: se
  // muestra el título de la tarea para no dejar la fila vacía.
  const name =
    [reminder.first_name, reminder.last_name].filter(Boolean).join(' ') ||
    reminder.detail ||
    'Sin nombre';
  const parent = parentOf(reminder);
  const blocked = reminder.block_reason ? BLOCK_REASON_LABELS[reminder.block_reason] : null;
  const detail = config.detail(reminder);

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">
          {detail}
          {ownerName && <> · {ownerName}</>}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {reminder.sent_today ? (
          <Badge tone="won">
            <Check className="mr-1 h-3 w-3" aria-hidden="true" />
            Enviado hoy
          </Badge>
        ) : blocked ? (
          <Link
            to={HELP_LINKS.authorizations}
            title="¿Por qué no se puede enviar?"
            className="rounded-chip focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Badge tone="risk">{blocked} · ¿Por qué?</Badge>
          </Link>
        ) : (
          <>
            {reminder.kind === 'lead_no_contact' && reminder.phone && (
              <a
                href={`tel:${reminder.phone}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Llamar
              </a>
            )}
            {parent && (
              <WhatsAppAssistButton
                target={{
                  firstName: reminder.first_name ?? name,
                  lastName: reminder.last_name,
                  phone: reminder.phone,
                  parent,
                  contactId: reminder.contact_id ?? undefined,
                }}
                defaultTemplateId={reminder.template_id}
                extraVars={{
                  fecha_cita: formatAppointmentDate(reminder.appointment_date),
                  hora_cita: formatAppointmentTime(reminder.appointment_time),
                  producto: reminder.detail,
                }}
                label={config.action}
                followupTaskId={
                  FOLLOWUP_KINDS.includes(reminder.kind)
                    ? (reminder.task_id ?? undefined)
                    : undefined
                }
              />
            )}
          </>
        )}
      </div>
    </li>
  );
}

/**
 * Recordatorios de "Hoy" (RF-40, RF-41): leads sin primer contacto, citas de
 * mañana, propuestas sin respuesta, bienvenidas y cumpleaños, cada uno con su
 * plantilla de WhatsApp. Se calculan al abrir la vista; nada se envía solo.
 */
export function RemindersSection({ scope }: { scope: ReminderScope }) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const today = todayInBogota();
  const reminders = useQuery({
    ...todayRemindersQuery(companyId, scope, today),
    enabled: Boolean(companyId),
  });
  const showOwner = scope === 'team';
  const members = useQuery({
    ...membersQuery(companyId),
    enabled: Boolean(companyId) && showOwner,
  });
  const ownerName = (id: string) => members.data?.find((m) => m.id === id)?.full_name ?? '—';

  if (reminders.isPending) return null;
  if (reminders.isError) {
    return (
      <Card className="p-5 text-sm text-state-lost" role="alert">
        No pudimos cargar los recordatorios de hoy.
      </Card>
    );
  }

  const sections = KINDS.map(([kind, config]) => ({
    kind,
    config,
    items: sortReminders(reminders.data.filter((r) => r.kind === kind)),
  })).filter((s) => s.items.length > 0);

  if (sections.length === 0) return null;

  return (
    <div className="space-y-4">
      {sections.map(({ kind, config, items }) => {
        const Icon = config.icon;
        return (
          <Card
            key={kind}
            className={config.urgent ? 'border border-state-risk/40 p-5 md:p-6' : 'p-5 md:p-6'}
          >
            <h2 className="mb-2 flex items-center gap-2 text-[20px] font-semibold text-foreground">
              <Icon
                className={config.urgent ? 'h-5 w-5 text-state-risk' : 'h-5 w-5 text-brand'}
                aria-hidden="true"
              />
              {config.title}
              <span className="text-sm font-medium text-muted-foreground tabular-nums">
                {items.length}
              </span>
            </h2>
            <ul className="divide-y divide-border">
              {items.map((r) => (
                <ReminderRow
                  key={rowKey(r)}
                  reminder={r}
                  config={config}
                  ownerName={showOwner ? ownerName(r.owner_id) : null}
                />
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
