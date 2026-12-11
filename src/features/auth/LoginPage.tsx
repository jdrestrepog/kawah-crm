import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Check } from 'lucide-react';
import { KawahLogo } from '../../components/brand/KawahLogo';
import { supabase } from '../../lib/supabase';

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type LoginForm = z.infer<typeof loginSchema>;

const BENEFITS = [
  'Leads, oportunidades y seguimientos sin perder ninguno',
  'Tu día organizado: tareas, casos y pendientes',
  'Historial de compras de KawahPOS en la ficha del cliente',
];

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
    <div className="min-h-screen bg-background md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Panel de marca: Grafito sólido, sin degradados ni manchas (docs/spec-diseno.md §4) */}
      <aside className="hidden md:flex flex-col justify-between bg-sidebar p-12 text-sidebar-foreground">
        <KawahLogo tone="on-dark" />
        <div className="max-w-md">
          <h2 className="text-[28px] font-bold leading-tight">
            Tus clientes, ventas y soporte en un solo lugar.
          </h2>
          <p className="mt-3 text-[15px] text-sidebar-muted">
            El CRM de la familia Kawah, hecho para equipos pequeños que venden todos los días.
          </p>
          <ul className="mt-8 space-y-3 text-[15px]">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-sidebar-brand" aria-hidden="true" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-sidebar-muted">Kawah CRM</p>
      </aside>

      <div className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-card border border-border bg-card p-8">
          <div className="mb-8">
            <div className="md:hidden">
              <KawahLogo tone="auto" />
            </div>
            <h1 className="mt-6 md:mt-0 text-[28px] font-bold leading-tight text-foreground">
              Iniciar sesión
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Ingresa con tu cuenta de Kawah CRM.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Correo
              </label>
              <input
                type="email"
                autoComplete="email"
                {...register('email')}
                className="h-10 w-full rounded-control bg-muted px-3 text-[15px] text-foreground outline-none focus:ring-2 focus:ring-brand"
                placeholder="nombre@empresa.com"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-state-lost">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Contraseña
              </label>
              <input
                type="password"
                autoComplete="current-password"
                {...register('password')}
                className="h-10 w-full rounded-control bg-muted px-3 text-[15px] text-foreground outline-none focus:ring-2 focus:ring-brand"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-state-lost">{errors.password.message}</p>
              )}
            </div>

            {authError && (
              <p className="rounded-control border border-state-lost/30 bg-state-lost/5 px-3 py-2 text-sm text-state-lost">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 w-full rounded-control bg-primary text-[15px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Ingresando...' : 'Ingresar'}
            </button>
          </form>
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-brand underline">
              ¿Olvidaste tu contraseña?
            </summary>
            <p className="mt-2 text-muted-foreground">
              Pídele a tu administrador un enlace para crear una nueva: lo genera en Configuración →
              Usuarios y permisos → Restablecer contraseña. Si eres el administrador, escríbele al
              equipo de Kawah.
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
