import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Circle } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { startProgressQuery } from '../api/start-progress-api';
import { START_STEPS } from '../start-steps';
import { HelpLink } from './HelpLink';

/** Checklist que se marca sola con los datos de la empresa. */
export function StartChecklist() {
  const { company } = useAuth();
  const progress = useQuery({
    ...startProgressQuery(company?.id ?? ''),
    enabled: Boolean(company),
  });
  const done = progress.data ? START_STEPS.filter((s) => progress.data[s.key]).length : 0;
  const pct = Math.round((done / START_STEPS.length) * 100);

  return (
    <div className="my-4 rounded-card border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold text-foreground">
          Tu avance:{' '}
          <span className="tabular-nums">
            {progress.isPending ? '…' : `${done} de ${START_STEPS.length}`}
          </span>
        </p>
        {done === START_STEPS.length && (
          <span className="text-sm font-semibold text-state-won">¡Listo para vender!</span>
        )}
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-chip bg-muted"
        role="progressbar"
        aria-label="Avance de Empieza en 30 minutos"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
      </div>
      {progress.isError && (
        <p className="mt-2 text-xs text-muted-foreground">
          No pudimos revisar tu avance; sigue la lista.
        </p>
      )}
      <ol className="mt-4 space-y-3">
        {START_STEPS.map((step, i) => {
          const ok = progress.data?.[step.key] ?? false;
          return (
            <li key={step.key} className="flex gap-3">
              {ok ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-state-won"
                  aria-label="Hecho"
                />
              ) : (
                <Circle
                  className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground"
                  aria-label="Pendiente"
                />
              )}
              <div className="min-w-0">
                <p
                  className={
                    ok
                      ? 'font-medium text-muted-foreground line-through'
                      : 'font-medium text-foreground'
                  }
                >
                  {i + 1}. {step.title}
                </p>
                {!ok && (
                  <>
                    <p className="text-sm text-muted-foreground">{step.text}</p>
                    <HelpLink href={step.href}>{step.action}</HelpLink>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
