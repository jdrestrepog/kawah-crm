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
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLE_LABELS } from '@/lib/permissions';
import { supabase } from '@/lib/supabase';
import {
  acceptInvitationAsUser,
  acceptInvitationWithPassword,
  InvitationAcceptError,
  invitationPreviewQuery,
  type InvitationStatus,
} from '../api/invitations-api';
import { acceptInvitationSchema, type AcceptInvitationValues } from '../schemas/invitation-schemas';

const STATUS_MESSAGES: Record<Exclude<InvitationStatus, 'valid'>, string> = {
  used: 'Esta invitación ya se usó. Si es tuya, inicia sesión normalmente.',
  revoked: 'Esta invitación fue revocada. Pide un enlace nuevo a tu administrador.',
  expired: 'Esta invitación venció. Pide un enlace nuevo a tu administrador.',
  company_suspended: 'La empresa de esta invitación está suspendida.',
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

/** Entra a la app con la sesión ya cargada (AuthProvider lee el perfil nuevo). */
function goHome() {
  window.location.assign('/');
}

/** /invitacion/:enlace — aceptar una invitación por enlace (RF-20a). */
export function AcceptInvitationPage() {
  const { token = '' } = useParams();
  const { session, profile, signOut, loading } = useAuth();
  const preview = useQuery({ ...invitationPreviewQuery(token), enabled: Boolean(token) });
  const [mode, setMode] = useState<'new' | 'login'>('new');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInvitationValues>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { password: '', confirm: '' },
  });
  const [loginPassword, setLoginPassword] = useState('');

  if (preview.isPending || loading) {
    return (
      <Shell>
        <LoadingState />
      </Shell>
    );
  }
  const inv = preview.data;
  if (preview.isError || !inv) {
    return (
      <Shell>
        <p className="text-center text-foreground">Este enlace de invitación no es válido.</p>
      </Shell>
    );
  }
  if (inv.status !== 'valid') {
    return (
      <Shell>
        <p className="text-center text-foreground">{STATUS_MESSAGES[inv.status]}</p>
      </Shell>
    );
  }

  const header = (
    <div className="mb-6 text-center">
      <p className="text-sm text-muted-foreground">Te invitaron a</p>
      <h1 className="mt-1 text-[24px] leading-tight font-bold text-foreground">
        {inv.company_name}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        como <strong>{ROLE_LABELS[inv.role]}</strong> · {inv.email}
      </p>
    </div>
  );

  // Ya tiene sesión abierta
  if (session) {
    if (profile) {
      return (
        <Shell>
          {header}
          <p className="text-sm text-foreground">
            Tu usuario ya pertenece a una empresa. Para aceptar esta invitación con otra cuenta,
            cierra sesión primero.
          </p>
          <Button variant="secondary" className="mt-4 w-full" onClick={signOut}>
            Cerrar sesión
          </Button>
        </Shell>
      );
    }
    return (
      <Shell>
        {header}
        <Button
          className="w-full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage(null);
            try {
              await acceptInvitationAsUser(token);
              goHome();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : 'No se pudo aceptar.');
              setBusy(false);
            }
          }}
        >
          Aceptar invitación
        </Button>
        {message && (
          <p role="alert" className="mt-3 text-sm text-state-lost">
            {message}
          </p>
        )}
      </Shell>
    );
  }

  // Ya tiene cuenta: inicia sesión y acepta
  if (mode === 'login') {
    return (
      <Shell>
        {header}
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMessage(null);
            const { error } = await supabase.auth.signInWithPassword({
              email: inv.email,
              password: loginPassword,
            });
            if (error) {
              setMessage('Correo o contraseña incorrectos.');
              setBusy(false);
              return;
            }
            try {
              await acceptInvitationAsUser(token);
              goHome();
            } catch (err) {
              setMessage(err instanceof Error ? err.message : 'No se pudo aceptar.');
              setBusy(false);
            }
          }}
        >
          <Field label="Tu contraseña actual">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            )}
          </Field>
          {message && (
            <p role="alert" className="text-sm text-state-lost">
              {message}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy || !loginPassword}>
            Iniciar sesión y aceptar
          </Button>
          <button
            type="button"
            className="w-full text-sm text-brand underline"
            onClick={() => setMode('new')}
          >
            No tengo cuenta
          </button>
        </form>
      </Shell>
    );
  }

  // Invitado nuevo: elige su contraseña
  return (
    <Shell>
      {header}
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit(async ({ password }) => {
          setBusy(true);
          setMessage(null);
          try {
            const email = await acceptInvitationWithPassword(token, password);
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw new Error('Tu cuenta quedó creada. Inicia sesión con tu correo.');
            goHome();
          } catch (error) {
            if (error instanceof InvitationAcceptError && error.code === 'account_exists') {
              setMode('login');
            }
            setMessage(error instanceof Error ? error.message : 'No se pudo completar.');
            setBusy(false);
          }
        })}
      >
        <Field
          label="Crea tu contraseña"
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
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Creando tu cuenta…' : 'Crear mi cuenta y entrar'}
        </Button>
        <button
          type="button"
          className="w-full text-sm text-brand underline"
          onClick={() => setMode('login')}
        >
          Ya tengo cuenta en Kawah CRM
        </button>
      </form>
    </Shell>
  );
}
