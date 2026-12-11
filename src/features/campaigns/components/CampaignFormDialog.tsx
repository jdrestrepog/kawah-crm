import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/features/auth/AuthProvider';
import { messageTemplatesQuery } from '@/features/messaging';
import { membersQuery } from '@/features/users';
import { segmentsQuery } from '../api/campaigns-api';
import { useCampaignMutations } from '../hooks/useCampaignMutations';
import {
  campaignFormSchema,
  type CampaignFormInput,
  type CampaignFormValues,
} from '../schemas/campaign-schemas';

export function CampaignFormDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { company, profile } = useAuth();
  const companyId = company?.id ?? '';
  const navigate = useNavigate();
  const templates = useQuery({
    ...messageTemplatesQuery(companyId),
    enabled: open && Boolean(companyId),
  });
  const segments = useQuery({ ...segmentsQuery(companyId), enabled: open && Boolean(companyId) });
  const members = useQuery({ ...membersQuery(companyId), enabled: open && Boolean(companyId) });
  const { createCampaign } = useCampaignMutations();

  const defaults: CampaignFormInput = {
    name: '',
    goal: '',
    template_id: '',
    segment_id: '',
    assigned_to: profile?.id ?? '',
    starts_on: '',
    ends_on: '',
    target_count: '',
  };

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CampaignFormInput, unknown, CampaignFormValues>({
    resolver: zodResolver(campaignFormSchema),
    defaultValues: defaults,
  });

  useEffect(() => {
    if (open) reset({ ...defaults, assigned_to: profile?.id ?? '' });
    // defaults depende solo del perfil; se reinicia al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reset, profile?.id]);

  // Las campañas son publicidad: solo plantillas de WhatsApp activas y publicitarias.
  const marketingTemplates = (templates.data ?? []).filter(
    (t) => t.channel === 'whatsapp' && t.purpose === 'marketing' && t.active,
  );
  const activeMembers = (members.data ?? []).filter((m) => m.is_active && m.role !== 'support');

  async function onSubmit(values: CampaignFormValues) {
    try {
      const id = await createCampaign.mutateAsync(values);
      onClose();
      navigate(`/campanas/${id}`);
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo crear la campaña.',
      });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nueva campaña"
      description="Se guarda como borrador. Al activarla se congela la lista de personas."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="campaign-form" disabled={isSubmitting}>
            Crear borrador
          </Button>
        </>
      }
    >
      <form id="campaign-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Nombre" error={errors.name?.message}>
          {(p) => <Input {...p} {...register('name')} placeholder="Ej. Promoción de diciembre" />}
        </Field>
        <Field label="Objetivo" hint="Qué quieres lograr. Opcional." error={errors.goal?.message}>
          {(p) => <Textarea {...p} {...register('goal')} />}
        </Field>
        <Field
          label="Plantilla de WhatsApp"
          hint={
            templates.isSuccess && marketingTemplates.length === 0
              ? 'No hay plantillas publicitarias activas. Créalas en Configuración → Plantillas.'
              : 'Solo plantillas publicitarias activas.'
          }
          error={errors.template_id?.message}
        >
          {(p) => (
            <Select {...p} {...register('template_id')}>
              <option value="">Elige una plantilla</option>
              {marketingTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Segmento"
          hint={
            segments.isSuccess && segments.data.length === 0
              ? 'Primero crea un segmento en la pestaña Segmentos.'
              : undefined
          }
          error={errors.segment_id?.message}
        >
          {(p) => (
            <Select {...p} {...register('segment_id')}>
              <option value="">Elige un segmento</option>
              {(segments.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Responsable"
          hint="Quien trabaja la cola."
          error={errors.assigned_to?.message}
        >
          {(p) => (
            <Select {...p} {...register('assigned_to')}>
              <option value="">Elige un responsable</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Inicio" error={errors.starts_on?.message}>
            {(p) => <Input {...p} type="date" {...register('starts_on')} />}
          </Field>
          <Field label="Fin" error={errors.ends_on?.message}>
            {(p) => <Input {...p} type="date" {...register('ends_on')} />}
          </Field>
          <Field label="Meta de envíos" error={errors.target_count?.message}>
            {(p) => <Input {...p} inputMode="numeric" {...register('target_count')} />}
          </Field>
        </div>
        {errors.root && (
          <p role="alert" className="text-sm text-state-lost">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
