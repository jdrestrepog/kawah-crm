import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Diálogos abiertos, del más antiguo al más reciente: Esc cierra solo el de arriba. */
const openStack: string[] = [];

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** "sheet": panel lateral (formularios largos). "center": diálogo corto. */
  variant?: 'sheet' | 'center';
  children: ReactNode;
  footer?: ReactNode;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  variant = 'center',
  children,
  footer,
}: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // onClose suele ser una función nueva en cada render: se lee desde una ref para no
  // re-ejecutar el efecto (eso movería el foco al primer campo mientras se escribe).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    openStack.push(titleId);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openStack[openStack.length - 1] === titleId) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const first = panelRef.current?.querySelector<HTMLElement>(
      'input, select, textarea, button:not([data-close])',
    );
    first?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      openStack.splice(openStack.indexOf(titleId), 1);
      previous?.focus();
    };
  }, [open, titleId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <button
        type="button"
        aria-label="Cerrar"
        data-close
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative flex flex-col bg-card shadow-floating',
          variant === 'sheet'
            ? 'ml-auto h-full w-full max-w-lg'
            : 'm-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md rounded-card',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <h2 id={titleId} className="text-[20px] font-semibold text-foreground">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button
            type="button"
            data-close
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-control p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>
        )}
      </div>
    </div>
  );
}
