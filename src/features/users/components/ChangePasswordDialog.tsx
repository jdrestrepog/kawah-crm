import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input } from '@/components/ui/Field';
import { changeOwnPassword } from '../api/password-api';
import { acceptInvitationSchema, type AcceptInvitationValues } from '../schemas/invitation-schemas';

/** Cambiar la propia contraseña con la sesión abierta. */
export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationValues>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: { password: '', confirm: '' },
  });

  function close() {
    reset();
    setDone(false);
    onClose();
  }

  return (
    <Dialog open={open} onClose={close} title="Cambiar contraseña">
      {done ? (
        <div className="space-y-4">
          <p className="text-sm text-foreground">Listo. Tu contraseña quedó cambiada.</p>
          <div className="flex justify-end">
            <Button onClick={close}>Cerrar</Button>
          </div>
        </div>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={handleSubmit(async ({ password }) => {
            try {
              await changeOwnPassword(password);
              setDone(true);
            } catch (error) {
              setError('root', {
                message: error instanceof Error ? error.message : 'No se pudo cambiar.',
              });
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
          {errors.root && (
            <p role="alert" className="text-sm text-state-lost">
              {errors.root.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              Cambiar contraseña
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
