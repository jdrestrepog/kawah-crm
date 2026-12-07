/**
 * Símbolo y firma de la familia Kawah (docs/spec-diseno.md §1).
 * Geometría oficial: no modificar trazos, ángulos ni grosores.
 */

export type KawahLogoTone = 'auto' | 'color' | 'on-dark' | 'mono';

interface KawahLogoProps {
  /** Tamaño del símbolo en px. */
  size?: number;
  tone?: KawahLogoTone;
  /** Muestra la firma «kawah crm» junto al símbolo. La K nunca va sola en la interfaz. */
  withWordmark?: boolean;
  className?: string;
}

const TONES: Record<KawahLogoTone, { ink: string; leg: string; kawah: string; crm: string }> = {
  auto: {
    ink: 'stroke-[#1D1D1F] dark:stroke-[#F2F2F4]',
    leg: 'stroke-[#0F766E] dark:stroke-[#5EEAD4]',
    kawah: 'text-foreground',
    crm: 'text-muted-foreground',
  },
  color: {
    ink: 'stroke-[#1D1D1F]',
    leg: 'stroke-[#0F766E]',
    kawah: 'text-[#1D1D1F]',
    crm: 'text-[#6E6E73]',
  },
  'on-dark': {
    ink: 'stroke-[#F2F2F4]',
    leg: 'stroke-[#5EEAD4]',
    kawah: 'text-[#F2F2F4]',
    crm: 'text-[#A1A1A6]',
  },
  mono: {
    ink: 'stroke-current',
    leg: 'stroke-current',
    kawah: '',
    crm: 'opacity-70',
  },
};

export function KawahLogo({
  size = 26,
  tone = 'auto',
  withWordmark = true,
  className = '',
}: KawahLogoProps) {
  const small = size <= 24;
  const colors = TONES[tone];

  const symbol = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      strokeLinecap="round"
      strokeWidth={small ? 16 : 14}
      aria-hidden={withWordmark ? true : undefined}
      role={withWordmark ? undefined : 'img'}
      aria-label={withWordmark ? undefined : 'Kawah CRM'}
    >
      <path d="M28 16V84" className={colors.ink} />
      <path d="M72 16L35 53" className={colors.ink} />
      <path d={small ? 'M56 68L72 84' : 'M53 65L72 84'} className={colors.leg} />
    </svg>
  );

  if (!withWordmark) return symbol;

  return (
    <span className={`inline-flex select-none items-center gap-2 ${className}`}>
      {symbol}
      <span
        className="inline-flex items-baseline gap-1 text-[19px] leading-none"
        aria-label="Kawah CRM"
      >
        <span className={`font-bold tracking-[-0.04em] ${colors.kawah}`}>kawah</span>
        <span className={`font-medium ${colors.crm}`}>crm</span>
      </span>
    </span>
  );
}
