import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BrandMark } from '../../components/ui/BrandMark';
import { supabase } from '../../lib/supabase';

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const [authError, setAuthError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginForm) {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    if (error) {
      setAuthError('Correo o contraseña incorrectos.');
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-[16px] border border-border bg-bg p-8">
        <div className="mb-8">
          <BrandMark variant="light" />
          <h1 className="mt-6 text-[28px] font-bold leading-tight text-ink">
            Iniciar sesión
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Ingresa con tu cuenta de Kawah CRM.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
              Correo
            </label>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="h-10 w-full rounded-lg bg-panel px-3 text-[15px] text-ink outline-none focus:ring-2 focus:ring-brand"
              placeholder="nombre@empresa.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-state-lost">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wide text-ink-secondary mb-1.5">
              Contraseña
            </label>
            <input
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="h-10 w-full rounded-lg bg-panel px-3 text-[15px] text-ink outline-none focus:ring-2 focus:ring-brand"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-state-lost">
                {errors.password.message}
              </p>
            )}
          </div>

          {authError && (
            <p className="rounded-lg border border-state-lost/30 bg-state-lost/5 px-3 py-2 text-sm text-state-lost">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 w-full rounded-lg bg-ink text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  );
}
