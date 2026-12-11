import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import type { MessageChannel, MessagePurpose } from '@/lib/db';
import { canManageTemplates } from '@/lib/permissions';
import { companyBrandingQuery } from '../api/branding-api';
import {
  createMessageTemplate,
  messageTemplatesQuery,
  templateKeys,
  toggleMessageTemplate,
} from '../api/templates-api';
import { renderTemplate, SUPPORTED_TEMPLATE_VARS } from '../render-template';

export function TemplatesTab({ companyId }: { companyId: string }) {
  const { company, profile } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = profile ? canManageTemplates(profile.role) : false;

  const [channel, setChannel] = useState<MessageChannel>('whatsapp');
  const [purpose, setPurpose] = useState<MessagePurpose>('transactional');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const templatesQ = useQuery({ ...messageTemplatesQuery(companyId), enabled: Boolean(companyId) });
  const brandingQ = useQuery({ ...companyBrandingQuery(companyId), enabled: Boolean(companyId) });

  const createMut = useMutation({
    mutationFn: () =>
      createMessageTemplate({
        companyId,
        channel,
        purpose,
        name,
        subject: channel === 'email' ? subject : null,
        body,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      setName('');
      setSubject('');
      setBody('');
      queryClient.invalidateQueries({ queryKey: templateKeys.all(companyId) });
    },
    onError: (err) =>
      setErrorMsg(err instanceof Error ? err.message : 'Error al guardar plantilla.'),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      toggleMessageTemplate(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templateKeys.all(companyId) }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !body.trim()) {
      setErrorMsg('El nombre y el cuerpo de la plantilla son obligatorios.');
      return;
    }
    createMut.mutate();
  }

  const b = brandingQ.data;
  const preview = renderTemplate(body, {
    nombre: 'Laura',
    apellido: 'Gómez',
    vendedor: profile?.full_name ?? 'Asesor',
    empresa: b?.trade_name ?? company?.name ?? 'Tu Empresa',
    telefono_empresa: b?.phone,
    whatsapp_empresa: b?.whatsapp,
    direccion: b?.address,
    sitio_web: b?.website,
    horario: b?.business_hours,
    firma: b?.signature,
  });

  const templates = templatesQ.data ?? [];

  return (
    <Card className="p-6 space-y-6">
      <div>
        <h2 className="text-[20px] font-semibold text-foreground">Plantillas de mensaje</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Variables disponibles:{' '}
          <span className="font-mono">
            {SUPPORTED_TEMPLATE_VARS.map((v) => `{${v}}`).join(' ')}
          </span>
        </p>
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Canal"
                value={channel}
                onChange={(e) => setChannel(e.target.value as MessageChannel)}
                className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Correo</option>
              </select>
              <select
                aria-label="Tipo"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as MessagePurpose)}
                className="h-10 rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="transactional">Transaccional</option>
                <option value="marketing">Publicitaria</option>
              </select>
            </div>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre de la plantilla (ej. Saludo inicial)"
              className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />

            {channel === 'email' && (
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Asunto del correo"
                className="h-10 w-full rounded-control bg-muted px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
              />
            )}

            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Hola {nombre}, soy {vendedor} de {empresa}..."
              className="w-full rounded-control bg-muted p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand"
            />

            {errorMsg && <p className="text-xs text-state-lost">{errorMsg}</p>}

            <Button type="submit" disabled={createMut.isPending}>
              <Plus className="h-4 w-4" />
              Guardar plantilla
            </Button>
          </div>

          <div className="rounded-control border border-border bg-muted/40 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Vista previa con datos de ejemplo
            </p>
            <p className="whitespace-pre-wrap text-sm text-foreground">
              {preview.text || 'Escribe el texto para ver la vista previa aquí.'}
            </p>
            {preview.missing.length > 0 && (
              <p className="text-xs text-state-risk">
                Variables sin valor en Marca:{' '}
                <span className="font-mono">{preview.missing.map((v) => `{${v}}`).join(', ')}</span>
              </p>
            )}
          </div>
        </form>
      )}

      {templatesQ.isLoading ? (
        <LoadingState />
      ) : templatesQ.isError ? (
        <ErrorState error={templatesQ.error} onRetry={() => templatesQ.refetch()} />
      ) : templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aún no hay plantillas creadas.</p>
      ) : (
        <div className="divide-y divide-border">
          {templates.map((t) => (
            <div key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">
                  {t.name}{' '}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {t.channel === 'whatsapp' ? 'WhatsApp' : 'Correo'} ·{' '}
                    {t.purpose === 'marketing' ? 'Publicitaria' : 'Transaccional'}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{t.body}</p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={toggleMut.isPending}
                  onClick={() => toggleMut.mutate({ id: t.id, active: !t.active })}
                  className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground cursor-pointer"
                >
                  {t.active ? 'Activa' : 'Inactiva'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
