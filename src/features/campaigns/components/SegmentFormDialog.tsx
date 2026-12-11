import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select } from '@/components/ui/Field';
import { ACCOUNT_STATUS_LABELS } from '@/features/accounts';
import { useAuth } from '@/features/auth/AuthProvider';
import { LEAD_SOURCES, LEAD_STATUS_LABELS } from '@/features/leads';
import { TagInput } from '@/features/tags';
import { membersQuery } from '@/features/users';
import { segmentPreviewQuery } from '../api/campaigns-api';
import { MONTH_LABELS, SEGMENT_ENTITY_LABELS } from '../campaign-utils';
import { useCampaignMutations } from '../hooks/useCampaignMutations';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  EMPTY_SEGMENT_FORM,
  segmentFiltersSchema,
  segmentFormSchema,
  toSegmentFilters,
  type SegmentFormValues,
} from '../schemas/campaign-schemas';

const CHECK = 'h-4 w-4 rounded accent-brand';

function CheckboxGroup({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {options.map((o) => (
          <label key={o.value} className="inline-flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className={CHECK}
              checked={value.includes(o.value)}
              onChange={(e) =>
                onChange(
                  e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value),
                )
              }
            />
            {o.label}
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Sin marcar = todos.</p>
    </fieldset>
  );
}

function PreviewPanel({ values }: { values: SegmentFormValues }) {
  const { company } = useAuth();
  const companyId = company?.id ?? '';
  // Se compara como texto para que el retardo no se reinicie en cada render.
  const key = useDebouncedValue(JSON.stringify([values.entity, toSegmentFilters(values)]));
  const [entity, filters] = useMemo(() => {
    const [e, f] = JSON.parse(key) as [SegmentFormValues['entity'], unknown];
    return [e, segmentFiltersSchema.parse(f)] as const;
  }, [key]);
  const preview = useQuery({
    ...segmentPreviewQuery(companyId, entity, filters),
    enabled: Boolean(companyId),
  });

  return (
    <div aria-live="polite" className="rounded-control bg-muted p-4 text-sm">
      {preview.isPending ? (
        <p className="text-muted-foreground">Calculando…</p>
      ) : preview.isError ? (
        <p className="text-state-lost">No pudimos calcular la vista previa.</p>
      ) : (
        <>
          <p className="text-foreground">
            <span className="text-2xl font-bold tabular-nums">{preview.data.eligible}</span>{' '}
            personas recibirían la campaña
          </p>
          <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground tabular-nums">
            <li>Cumplen los filtros: {preview.data.total}</li>
            <li>Sin teléfono válido: {preview.data.no_phone}</li>
            <li>Sin autorización de WhatsApp publicitario: {preview.data.no_consent}</li>
            <li>Pidieron no ser contactadas: {preview.data.do_not_contact}</li>
          </ul>
        </>
      )}
    </div>
  );
}

export function SegmentFormDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { company } = useAuth();
  const members = useQuery({ ...membersQuery(company?.id ?? ''), enabled: Boolean(company) });
  const { createSegment } = useCampaignMutations();
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SegmentFormValues>({
    resolver: zodResolver(segmentFormSchema),
    defaultValues: EMPTY_SEGMENT_FORM,
  });
  const values = useWatch({ control }) as SegmentFormValues;

  useEffect(() => {
    if (open) reset(EMPTY_SEGMENT_FORM);
  }, [open, reset]);

  async function onSubmit(v: SegmentFormValues) {
    try {
      await createSegment.mutateAsync({
        name: v.name,
        entity: v.entity,
        filters: toSegmentFilters(v),
      });
      onClose();
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'No se pudo guardar el segmento.',
      });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      title="Nuevo segmento"
      description="Elige a quién va dirigida una campaña. Solo reciben quienes autorizaron WhatsApp publicitario."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="segment-form" disabled={isSubmitting}>
            Guardar segmento
          </Button>
        </>
      }
    >
      <form id="segment-form" onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Field label="Nombre" error={errors.name?.message}>
          {(p) => <Input {...p} {...register('name')} placeholder="Ej. Clientes de Medellín" />}
        </Field>

        <Field label="A quién" error={errors.entity?.message}>
          {(p) => (
            <Select {...p} {...register('entity')}>
              {(Object.keys(SEGMENT_ENTITY_LABELS) as SegmentFormValues['entity'][]).map((e) => (
                <option key={e} value={e}>
                  {SEGMENT_ENTITY_LABELS[e]}
                </option>
              ))}
            </Select>
          )}
        </Field>

        {values.entity === 'lead' ? (
          <>
            <CheckboxGroup
              legend="Estado del lead"
              options={Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
              value={values.lead_statuses ?? []}
              onChange={(next) => setValue('lead_statuses', next)}
            />
            <CheckboxGroup
              legend="Origen"
              options={LEAD_SOURCES.map((s) => ({ value: s.value, label: s.label }))}
              value={values.sources ?? []}
              onChange={(next) => setValue('sources', next)}
            />
          </>
        ) : (
          <CheckboxGroup
            legend="Estado de la cuenta"
            options={Object.entries(ACCOUNT_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            value={values.account_statuses ?? []}
            onChange={(next) => setValue('account_statuses', next)}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Responsable" error={errors.owner_id?.message}>
            {(p) => (
              <Select {...p} {...register('owner_id')}>
                <option value="">Todos</option>
                {(members.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Cumpleaños en" error={errors.birthday_month?.message}>
            {(p) => (
              <Select {...p} {...register('birthday_month')}>
                <option value="">Cualquier mes</option>
                {MONTH_LABELS.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Ciudades"
            hint="Separadas por coma. Vacío = todas."
            error={errors.cities?.message}
          >
            {(p) => <Input {...p} {...register('cities')} placeholder="Medellín, Envigado" />}
          </Field>
          <Field
            label="Sin actividad hace (días)"
            hint="Ej. 30 para retomar a quien no has contactado en un mes."
            error={errors.inactive_days?.message}
          >
            {(p) => <Input {...p} inputMode="numeric" {...register('inactive_days')} />}
          </Field>
        </div>

        <TagInput
          label="Con alguna de estas etiquetas"
          hint="Vacío = sin filtrar por etiquetas. En contactos cuenta también la etiqueta de la cuenta."
          value={values.tags ?? []}
          onChange={(next) => setValue('tags', next)}
        />

        <PreviewPanel values={{ ...EMPTY_SEGMENT_FORM, ...values }} />

        {errors.root && (
          <p role="alert" className="text-sm text-state-lost">
            {errors.root.message}
          </p>
        )}
      </form>
    </Dialog>
  );
}
