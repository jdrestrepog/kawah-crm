import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { companyBrandingQuery, getMissingMarketingBrandingFields } from '../api/branding-api';
import { messageTemplatesQuery } from '../api/templates-api';
import {
  recentMarketingQuery,
  registerWhatsAppSend,
  whatsappConsentQuery,
  whatsappKeys,
  type MessageSubject,
} from '../api/whatsapp-api';
import { buildWhatsAppUrl, normalizeWhatsAppPhone, renderTemplate } from '../render-template';

export interface WhatsAppTarget {
  firstName: string;
  lastName?: string | null;
  phone: string | null | undefined;
  parent: { kind: 'lead' | 'account' | 'opportunity'; id: string };
  /** Contacto de la cuenta: es la persona que autoriza y a quien aplica el tope. */
  contactId?: string;
}

/** Persona del mensaje para autorización y tope: el lead o el contacto. */
function subjectOf(target: WhatsAppTarget): MessageSubject | null {
  if (target.parent.kind === 'lead') return { type: 'lead', id: target.parent.id };
  if (target.contactId) return { type: 'contact', id: target.contactId };
  return null;
}

export function WhatsAppAssistButton({
  target,
  size = 'sm',
}: {
  target: WhatsAppTarget;
  size?: 'sm' | 'md';
}) {
  const { company, profile } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id ?? '';
  const subject = subjectOf(target);

  const [open, setOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [messageText, setMessageText] = useState('');
  const [missingVars, setMissingVars] = useState<string[]>([]);
  const [awaitingReturn, setAwaitingReturn] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const validPhone = normalizeWhatsAppPhone(target.phone);

  const templatesQ = useQuery({
    ...messageTemplatesQuery(companyId),
    enabled: open && Boolean(companyId),
  });
  const brandingQ = useQuery({
    ...companyBrandingQuery(companyId),
    enabled: open && Boolean(companyId),
  });
  const consentQ = useQuery({
    ...whatsappConsentQuery(companyId, subject ?? { type: 'lead', id: '' }),
    enabled: open && Boolean(companyId) && Boolean(subject),
  });
  const recentMarketingQ = useQuery({
    ...recentMarketingQuery(companyId, subject ?? { type: 'lead', id: '' }),
    enabled: open && Boolean(companyId) && Boolean(subject),
  });

  const waTemplates = (templatesQ.data ?? []).filter((t) => t.channel === 'whatsapp' && t.active);
  const selectedTemplate = waTemplates.find((t) => t.id === selectedTemplateId);
  const isMarketing = selectedTemplate?.purpose === 'marketing';
  const missingBranding = isMarketing ? getMissingMarketingBrandingFields(brandingQ.data) : [];
  const consent = consentQ.data ?? 'unknown';
  const marketingBlockReason = !isMarketing
    ? null
    : missingBranding.length > 0
      ? `Completa en Configuración → Marca antes de enviar publicidad: ${missingBranding.join(', ')}.`
      : !subject
        ? 'Para enviar publicidad elige un lead o un contacto con autorización.'
        : consent === 'denied'
          ? 'Esta persona pidió no ser contactada.'
          : consent !== 'granted'
            ? 'Esta persona no ha autorizado mensajes publicitarios por WhatsApp.'
            : recentMarketingQ.data
              ? 'Esta persona ya recibió un mensaje publicitario en los últimos 7 días.'
              : null;

  function applyTemplate(templateId: string) {
    setSelectedTemplateId(templateId);
    const tpl = waTemplates.find((t) => t.id === templateId);
    if (!tpl) {
      setMessageText('');
      setMissingVars([]);
      return;
    }
    const b = brandingQ.data;
    const rendered = renderTemplate(tpl.body, {
      nombre: target.firstName,
      apellido: target.lastName,
      vendedor: profile?.full_name,
      empresa: b?.trade_name ?? company?.name,
      telefono_empresa: b?.phone,
      whatsapp_empresa: b?.whatsapp,
      direccion: b?.address,
      sitio_web: b?.website,
      horario: b?.business_hours,
      firma: b?.signature,
    });
    setMessageText(rendered.text);
    setMissingVars(rendered.missing);
  }

  useEffect(() => {
    if (!awaitingReturn) return;
    function onReturn() {
      if (document.visibilityState === 'visible') {
        setAwaitingReturn(false);
        setShowConfirm(true);
      }
    }
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [awaitingReturn]);

  const registerActivityMut = useMutation({
    mutationFn: (responded: boolean) => {
      const text = messageText.trim() || 'Mensaje enviado por WhatsApp';
      return registerWhatsAppSend({
        body: responded ? `${text}\n\n[El cliente respondió]` : text,
        isMarketing,
        leadId: target.parent.kind === 'lead' ? target.parent.id : undefined,
        accountId: target.parent.kind === 'account' ? target.parent.id : undefined,
        opportunityId: target.parent.kind === 'opportunity' ? target.parent.id : undefined,
        contactId: target.contactId,
      });
    },
    onSuccess: () => {
      setSaveError(null);
      setShowConfirm(false);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['activities'] });
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: whatsappKeys.all });
    },
    onError: (err) => setSaveError(err instanceof Error ? err.message : 'No pudimos registrar la actividad.'),
  });

  function handleOpenWhatsApp() {
    const url = buildWhatsAppUrl(target.phone, messageText);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    setAwaitingReturn(true);
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size={size}
        disabled={!validPhone}
        title={validPhone ? 'Enviar WhatsApp asistido' : 'Sin teléfono válido para WhatsApp'}
        onClick={() => {
          setShowConfirm(false);
          setSaveError(null);
          setOpen(true);
        }}
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
        WhatsApp
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`WhatsApp a ${target.firstName}`}
        description={
          validPhone
            ? `Destino: +${validPhone}`
            : 'Este registro no tiene un teléfono válido.'
        }
      >
        {showConfirm ? (
          <div className="space-y-4">
            <p className="text-sm font-medium text-foreground">
              ¿Se envió el mensaje por WhatsApp?
            </p>
            <p className="text-xs text-muted-foreground">
              Si confirmas, registraremos automáticamente una actividad de WhatsApp en este
              registro.
            </p>
            {saveError && <p className="text-xs text-state-lost">{saveError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={registerActivityMut.isPending}
                onClick={() => registerActivityMut.mutate(false)}
              >
                Sí, se envió
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={registerActivityMut.isPending}
                onClick={() => registerActivityMut.mutate(true)}
              >
                Respondió
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={registerActivityMut.isPending}
                onClick={() => {
                  setShowConfirm(false);
                  setOpen(false);
                }}
              >
                No se envió
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                Plantilla (opcional)
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="">Sin plantilla (escribir mensaje libre)</option>
                {waTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.purpose === 'marketing' ? 'Publicitaria' : 'Transaccional'})
                  </option>
                ))}
              </select>
            </div>

            {missingVars.length > 0 && (
              <p className="text-xs text-state-risk">
                Variables sin valor en esta empresa/contacto:{' '}
                <span className="font-mono">{missingVars.map((v) => `{${v}}`).join(', ')}</span>
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-muted-foreground mb-1">
                Mensaje
              </label>
              <textarea
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Escribe o edita el mensaje antes de abrir WhatsApp..."
                className="w-full rounded-control bg-muted p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            {marketingBlockReason && (
              <p className="rounded-control border border-state-lost/30 bg-state-lost/5 px-3 py-2 text-xs text-state-lost">
                {marketingBlockReason}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={!validPhone || Boolean(marketingBlockReason)}
                onClick={handleOpenWhatsApp}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Abrir WhatsApp
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
