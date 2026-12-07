interface BrandMarkProps {
  variant?: 'light' | 'dark';
}

/**
 * Firma oficial de Kawah CRM según la sección "Identidad visual" del spec:
 * K abierta (retícula 100u, trazo 14u) + "kawah" (700, -4%) + "crm" (500).
 * La K nunca va sola sin "crm" al lado.
 */
export function BrandMark({ variant = 'light' }: BrandMarkProps) {
  const strokeMain = variant === 'dark' ? '#F2F2F4' : '#1D1D1F';
  const strokeLeg = variant === 'dark' ? '#5EEAD4' : '#0F766E';
  const kawahColor = variant === 'dark' ? 'text-[#F2F2F4]' : 'text-ink';
  const crmColor = variant === 'dark' ? 'text-[#A1A1A6]' : 'text-ink-secondary';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
      >
        <line
          x1="28"
          y1="16"
          x2="28"
          y2="84"
          stroke={strokeMain}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <line
          x1="72"
          y1="16"
          x2="35"
          y2="53"
          stroke={strokeMain}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <line
          x1="53"
          y1="65"
          x2="72"
          y2="84"
          stroke={strokeLeg}
          strokeWidth="14"
          strokeLinecap="round"
        />
      </svg>
      <span className="inline-flex items-baseline gap-1 text-[19px] leading-none">
        <span className={`font-bold tracking-[-0.04em] ${kawahColor}`}>kawah</span>
        <span className={`font-medium ${crmColor}`}>crm</span>
      </span>
    </span>
  );
}
