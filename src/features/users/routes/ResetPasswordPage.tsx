import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { KawahLogo } from '@/components/brand/KawahLogo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Field';
import { LoadingState } from '@/components/ui/States';
import { supabase } from '@/lib/supabase';
import {
  passwordResetPreviewQuery,
  resetPasswordWithLink,
  type PasswordResetStatus,
} from '../api/password-api';
import { acceptInvitationSchema, type AcceptInvitationValues } from '../schemas/invitation-schemas';

const STATUS_MESSAGES: Record<Exclude<PasswordResetStatus, 'valid'>, string> = {
  used: 'Este enlace ya se usó. Si necesitas otro, pídeselo a tu administrador.',
  expired: 'Este enlace venció. Pídele uno nuevo a tu administrador.',
  inactive: 'Tu usuario o tu empresa están inactivos. Habla con tu administrador.',
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <KawahLogo tone="auto" />
        </div>
        <Card className="p-6 md:p-8">{children}</Card>
      </div>
    </main>
  );
}

/** /restablecer/:enlace — crear una contraseña nueva con el enlace del administrador. */
export function ResetPasswordPage() {
  const { token = '' } = useParams();
  const preview = useQuery({ ...passwordResetPreviewQuery(token), enabled: Boolean(token) });
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationValues>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { password: '', confirm: '' },
  });

  if (preview.isPending) {
    return (
      <Shell>
        <LoadingState />
      </Shell>
    );
  }
  const data = preview.data;
  if (preview.isError || !data) {
    return (
      <Shell>
        <p className="text-center text-foreground">Este enlace no es válido.</p>
      </Shell>
    );
  }
  if (data.status !== 'valid') {
    return (
      <Shell>
        <p className="text-center text-foreground">{STATUS_MESSAGES[data.status]}</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6 text-center">
        <h1 className="text-[24px] leading-tight font-bold text-foreground">
          Crea tu nueva contraseña
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.full_name} · {data.company_name}
        </p>
      </div>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(async ({ password }) => {
          setMessage(null);
          try {
            const email = await resetPasswordWithLink(token, password);
            await supabase.auth.signInWithPassword({ email, password });
            window.location.assign('/');
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'No se pudo cambiar.');
          }
        })}
      >
        <Field
          label="Nueva contraseña"
          hint="Mínimo 8 caracteres."
          error={errors.password?.message}
        >
          {(p) => (
            <Input {...p} type="password" autoComplete="new-password" {...register('password')} />
          )}
        </Field>
        <Field label="Repite la contraseña" error={errors.confirm?.message}>
          {(p) => (
            <Input {...p} type="password" autoComplete="new-password" {...register('confirm')} />
          )}
        </Field>
        {message && (
          <p role="alert" className="text-sm text-state-lost">
            {message}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar y entrar'}
        </Button>
      </form>
    </Shell>
  );
}
