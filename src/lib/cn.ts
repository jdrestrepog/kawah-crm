type ClassValue = string | false | null | undefined;

/** Combina clases condicionales: cn('a', cond && 'b'). */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ');
}
