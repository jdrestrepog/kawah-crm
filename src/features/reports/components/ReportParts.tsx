import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import type { TargetState } from '../report-math';

export function ReportSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-[20px] font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

/** Cifra destacada (hero number): sin gráfico cuando el dato es uno solo. */
export function StatTile({
  label,
  value,
  hint,
  state,
}: {
  label: string;
  value: string;
  hint?: string;
  state?: TargetState;
}) {
  return (
    <Card className="p-4">
      <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-[28px] leading-tight font-bold text-foreground tabular-nums">
        {value}
      </p>
      {hint && (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          {state && state !== 'none' && <TargetIcon state={state} />}
          {hint}
        </p>
      )}
    </Card>
  );
}

function TargetIcon({ state }: { state: 'met' | 'risk' }) {
  return state === 'met' ? (
    <CheckCircle2 className="h-3.5 w-3.5 text-state-won" aria-hidden="true" />
  ) : (
    <AlertTriangle className="h-3.5 w-3.5 text-state-risk" aria-hidden="true" />
  );
}

/** Valor frente a la meta: color + ícono + texto, nunca solo color. */
export function TargetValue({
  value,
  target,
  state,
  suffix = '',
}: {
  value: number | null;
  target: number;
  state: TargetState;
  suffix?: string;
}) {
  if (state === 'none' || value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-end gap-1 tabular-nums',
        state === 'met' ? 'text-state-won' : 'text-state-risk',
      )}
    >
      <TargetIcon state={state} />
      <span className="font-semibold">
        {value}
        {suffix}
      </span>
      <span className="text-xs text-muted-foreground">
        / {target}
        {suffix}
      </span>
      <span className="sr-only">
        {state === 'met' ? 'cumple la meta' : 'por debajo de la meta'}
      </span>
    </span>
  );
}

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  /** Texto a la derecha de la barra (valor formateado). */
  valueLabel: string;
  /** Detalle del tooltip al pasar o enfocar. */
  detail?: string;
}

/**
 * Barras horizontales de una sola serie (Petróleo): etiqueta, barra y valor directo.
 * Sin leyenda (una serie), con tooltip por barra al pasar el mouse o enfocar con teclado.
 */
export function HBarChart({ data, ariaLabel }: { data: BarDatum[]; ariaLabel: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={ariaLabel} className="space-y-0.5">
      {data.map((d) => (
        <li key={d.key} className="grid grid-cols-[minmax(7rem,11rem)_1fr_auto] items-center gap-3">
          <span className="truncate text-sm text-foreground">{d.label}</span>
          <span
            className="group relative flex h-7 items-center"
            tabIndex={0}
            aria-label={`${d.label}: ${d.valueLabel}${d.detail ? `. ${d.detail}` : ''}`}
          >
            <span
              className="block h-4 rounded-r-[4px] bg-brand transition-opacity group-hover:opacity-80"
              style={{ width: `${d.value === 0 ? 0 : Math.max(1, (d.value / max) * 100)}%` }}
            />
            {d.detail && (
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-0 z-10 mb-1 hidden rounded-control border border-border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-floating group-hover:block group-focus:block"
              >
                {d.detail}
              </span>
            )}
          </span>
          <span className="text-right text-sm font-semibold text-foreground tabular-nums">
            {d.valueLabel}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SimpleTable({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto md:-mx-6">
      <table className="w-full min-w-[32rem] text-sm">
        <thead>
          <tr className="border-b border-border">
            {head.map((h, i) => (
              <th
                key={i}
                className={cn(
                  'px-5 py-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase md:px-6',
                  i === 0 ? 'text-left' : 'text-right',
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, first }: { children: ReactNode; first?: boolean }) {
  return (
    <td
      className={cn(
        'px-5 py-2.5 md:px-6',
        first ? 'text-left text-foreground' : 'text-right tabular-nums',
      )}
    >
      {children}
    </td>
  );
}
