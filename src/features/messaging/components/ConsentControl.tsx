import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CheckCircle2, CircleHelp, ShieldQuestion } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Select } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { HELP_LINKS } from '@/lib/help-links';
import {
  CONSENT_SOURCES,
  grantWhatsAppConsent,
  whatsappConsentQuery,
  whatsappKeys,
  type ConsentSource,
  type MessageSubject,
} from '../api/whatsapp-api';

const CHIP = 'inline-flex items-center gap-1 rounded-chip px-2.5 py-1 text-[11px] font-medium';

/**
 * Estado de la autorización de WhatsApp publicitario de una persona y botón
 * para registrarla cuando la da de palabra, por WhatsApp o por escrito (RF-33).
 */
export function ConsentControl({ subject, name }: { subject: MessageSubject; name: string }) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const queryClient = useQueryClient();
  const consent = useQuery({
    ...whatsappConsentQuery(companyId, subject),
    enabled: Boolean(companyId),
  });
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<ConsentSource>('verbal');
  const [confirmed, setConfirmed] = useState(false);
  const grant = useMutation({
    mutationFn: () => grantWhatsAppConsent(companyId, profile?.id ?? '', subject, source),
    onSuccess: () => {
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: whatsappKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['today_reminders'] });
    },
  });

  if (consent.isPending || consent.isError) return null;

  if (consent.data === 'granted') {
    return (
      <span
        className={`${CHIP} bg-state-won/10 text-state-won`}
        title="Autorizó WhatsApp publicitario"
      >
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Autorizó publicidad
      </span>
    );
  }

  const denied = consent.data === 'denied';

  return (
    <>
      {denied ? (
        <span className={`${CHIP} bg-state-lost/10 text-state-lost`}>
          <Ban className="h-3 w-3" aria-hidden="true" />
          No contactar
        </span>
      ) : null}
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setConfirmed(false);
          setOpen(true);
        }}
      >
        <ShieldQuestion className="h-3.5 w-3.5" aria-hidden="true" />
        {denied ? 'Volvió a autorizar' : 'Registrar autorización'}
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Autorización de WhatsApp publicitario"
        description={`${name} acepta recibir promociones, recompras y cumpleaños por WhatsApp.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={!confirmed || grant.isPending} onClick={() => grant.mutate()}>
              Registrar
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="¿Cómo lo autorizó?">
            {(p) => (
              <Select
                {...p}
                value={source}
                onChange={(e) => setSource(e.target.value as ConsentSource)}
              >
                {CONSENT_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <label className="flex items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-brand"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>
              Confirmo que {name} autorizó recibir mensajes publicitarios por WhatsApp. Queda
              registrado con mi nombre y la fecha.
            </span>
          </label>
          <Link
            to={HELP_LINKS.authorizations}
            className="inline-flex items-center gap-1 text-sm text-brand underline"
          >
            <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
            ¿Por qué se pide y cómo pedirla?
          </Link>
          {grant.isError && (
            <p role="alert" className="text-sm text-state-lost">
              {grant.error.message}
            </p>
          )}
        </div>
      </Dialog>
    </>
  );
}
