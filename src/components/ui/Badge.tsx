import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone = 'neutral' | 'brand' | 'won' | 'risk' | 'lost';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-muted text-foreground',
  brand: 'bg-brand/10 text-brand',
  won: 'bg-state-won/10 text-state-won',
  risk: 'bg-state-risk/10 text-state-risk',
  lost: 'bg-state-lost/10 text-state-lost',
};

/** Chip con texto: el color nunca va solo (docs/spec-diseno.md §4). */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-chip px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
