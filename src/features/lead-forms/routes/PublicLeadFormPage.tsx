import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { LoadingState } from '@/components/ui/States';
import { publicLeadFormQuery, submitPublicLeadForm } from '../api/lead-forms-api';
import {
  EMPTY_PUBLIC_FORM,
  publicLeadFormSchema,
  type PublicLeadFormValues,
} from '../schemas/lead-form-schemas';

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-start justify-center bg-background px-4 py-10 md:items-center">
      <div className="w-full max-w-lg">{children}</div>
    </main>
  );
}

/**
 * Formulario público de captura de leads (RF-48). Se abre sin sesión desde
 * /f/:slug; el lead llega como entrante al responsable del formulario.
 */
export function PublicLeadFormPage() {
  const { slug = '' } = useParams();
  const form = useQuery({ ...publicLeadFormQuery(slug), enabled: Boolean(slug) });
  const submit = useMutation({
    mutationFn: (v: PublicLeadFormValues) => submitPublicLeadForm(slug, v),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PublicLeadFormValues>({
    resolver: zodResolver(publicLeadFormSchema),
    defaultValues: EMPTY_PUBLIC_FORM,
  });

  if (form.isPending) {
    return (
      <Shell>
        <LoadingState />
      </Shell>
    );
  }
  if (form.isError || !form.data) {
    return (
      <Shell>
        <Card className="p-8 text-center">
          <p className="text-foreground">Este formulario no está disponible.</p>
        </Card>
      </Shell>
    );
  }

  const f = form.data;

  if (submit.isSuccess) {
    return (
      <Shell>
        <Card className="flex flex-col items-center gap-3 p-8 text-center" role="status">
          <CheckCircle2 className="h-8 w-8 text-state-won" aria-hidden="true" />
          <h1 className="text-xl font-bold text-foreground">¡Gracias!</h1>
          <p className="text-muted-foreground">
            {f.thanks_message ??
              `Recibimos tus datos. Pronto te contactará alguien de ${f.trade_name}.`}
          </p>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <Card className="p-6 md:p-8">
        <p className="text-sm font-semibold text-brand">{f.trade_name}</p>
        <h1 className="mt-1 text-[24px] leading-tight font-bold text-foreground">{f.title}</h1>
        {f.intro && (
          <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{f.intro}</p>
        )}

        <form
          onSubmit={handleSubmit((v) => submit.mutate(v))}
          className="mt-6 space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" error={errors.first_name?.message}>
              {(p) => <Input {...p} autoComplete="given-name" {...register('first_name')} />}
            </Field>
            <Field label="Apellido" error={errors.last_name?.message}>
              {(p) => <Input {...p} autoComplete="family-name" {...register('last_name')} />}
            </Field>
            <Field label="Celular / WhatsApp" error={errors.phone?.message}>
              {(p) => (
                <Input
                  {...p}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  {...register('phone')}
                />
              )}
            </Field>
            <Field label="Correo" error={errors.email?.message}>
              {(p) => <Input {...p} type="email" autoComplete="email" {...register('email')} />}
            </Field>
          </div>
          <Field label="Ciudad" error={errors.city?.message}>
            {(p) => <Input {...p} autoComplete="address-level2" {...register('city')} />}
          </Field>
          <Field label="¿En qué te podemos ayudar?" error={errors.message?.message}>
            {(p) => <Textarea {...p} {...register('message')} />}
          </Field>

          {/* Campo oculto contra robots: fuera de pantalla y fuera del orden de tabulación */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Sitio web
              <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
            </label>
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-3 text-foreground">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-brand"
                aria-invalid={Boolean(errors.accept_data_policy)}
                {...register('accept_data_policy')}
              />
              <span>
                Autorizo a {f.trade_name} a tratar mis datos personales para contactarme
                {f.privacy_policy_url ? (
                  <>
                    , según su{' '}
                    <a
                      href={f.privacy_policy_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand underline"
                    >
                      política de tratamiento de datos
                    </a>
                  </>
                ) : null}
                .
              </span>
            </label>
            {errors.accept_data_policy && (
              <p className="text-xs text-state-lost">{errors.accept_data_policy.message}</p>
            )}
            <label className="flex items-start gap-3 text-foreground">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-brand"
                {...register('accept_marketing_whatsapp')}
              />
              <span>Quiero recibir promociones y novedades por WhatsApp (opcional).</span>
            </label>
          </div>

          {submit.isError && (
            <p
              role="alert"
              className="rounded-control bg-state-lost/10 px-3 py-2 text-sm text-state-lost"
            >
              {submit.error.message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submit.isPending}>
            {submit.isPending ? 'Enviando…' : 'Enviar'}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-xs text-muted-foreground">Kawah CRM</p>
    </Shell>
  );
}
