import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Check, Gift } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/AuthProvider';
import { WhatsAppAssistButton } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { todayInBogota } from '@/lib/dates';
import { todayRemindersQuery, type ReminderScope, type TodayReminder } from '../api/reminders-api';
import {
  BLOCK_REASON_LABELS,
  formatAppointmentDate,
  formatAppointmentTime,
  sortReminders,
} from '../reminder-utils';

function ReminderRow({
  reminder,
  detail,
  showOwner,
  ownerName,
}: {
  reminder: TodayReminder;
  detail: ReactNode;
  showOwner: boolean;
  ownerName: string;
}) {
  const name = [reminder.first_name, reminder.last_name].filter(Boolean).join(' ');
  const parent = reminder.lead_id
    ? { kind: 'lead' as const, id: reminder.lead_id }
    : reminder.account_id
      ? { kind: 'account' as const, id: reminder.account_id }
      : null;
  const blocked = reminder.block_reason ? BLOCK_REASON_LABELS[reminder.block_reason] : null;

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">
          {detail}
          {showOwner && <> · {ownerName}</>}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        {reminder.sent_today ? (
          <Badge tone="won">
            <Check className="mr-1 h-3 w-3" aria-hidden="true" />
            Enviado hoy
          </Badge>
        ) : blocked ? (
          <Badge tone="risk">{blocked}</Badge>
        ) : (
          parent && (
            <WhatsAppAssistButton
              target={{
                firstName: reminder.first_name,
                lastName: reminder.last_name,
                phone: reminder.phone,
                parent,
                contactId: reminder.contact_id ?? undefined,
              }}
              defaultTemplateId={reminder.template_id}
              extraVars={{
                fecha_cita: formatAppointmentDate(reminder.appointment_date),
                hora_cita: formatAppointmentTime(reminder.appointment_time),
              }}
              label={reminder.kind === 'birthday' ? 'Felicitar' : 'Confirmar'}
            />
          )
        )}
      </div>
    </li>
  );
}

/**
 * Recordatorios de "Hoy" (RF-40): cumpleaños de hoy y citas de mañana por
 * confirmar, cada uno con su plantilla de WhatsApp. Sin procesos programados.
 */
export function RemindersSection({ scope }: { scope: ReminderScope }) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  const today = todayInBogota();
  const reminders = useQuery({
    ...todayRemindersQuery(companyId, scope, today),
    enabled: Boolean(companyId),
  });
  const members = useQuery({
    ...membersQuery(companyId),
    enabled: Boolean(companyId) && scope === 'team',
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

  const birthdays = sortReminders(reminders.data.filter((r) => r.kind === 'birthday'));
  const appointments = sortReminders(
    reminders.data.filter((r) => r.kind === 'appointment_reminder'),
  );
  if (birthdays.length === 0 && appointments.length === 0) return null;

  const showOwner = scope === 'team';

  return (
    <div className="space-y-4">
      {birthdays.length > 0 && (
        <Card className="p-5 md:p-6">
          <h2 className="mb-2 flex items-center gap-2 text-[20px] font-semibold text-foreground">
            <Gift className="h-5 w-5 text-brand" aria-hidden="true" />
            Cumpleaños de hoy
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {birthdays.length}
            </span>
          </h2>
          <ul className="divide-y divide-border">
            {birthdays.map((r) => (
              <ReminderRow
                key={`b-${r.lead_id ?? r.contact_id}`}
                reminder={r}
                detail="Cumple años hoy"
                showOwner={showOwner}
                ownerName={ownerName(r.owner_id)}
              />
            ))}
          </ul>
        </Card>
      )}
      {appointments.length > 0 && (
        <Card className="p-5 md:p-6">
          <h2 className="mb-2 flex items-center gap-2 text-[20px] font-semibold text-foreground">
            <CalendarCheck className="h-5 w-5 text-brand" aria-hidden="true" />
            Citas de mañana por confirmar
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {appointments.length}
            </span>
          </h2>
          <ul className="divide-y divide-border">
            {appointments.map((r) => (
              <ReminderRow
                key={`a-${r.task_id}`}
                reminder={r}
                detail={
                  <>
                    {r.appointment_title}
                    {r.appointment_time && <> · {formatAppointmentTime(r.appointment_time)}</>}
                  </>
                }
                showOwner={showOwner}
                ownerName={ownerName(r.owner_id)}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
