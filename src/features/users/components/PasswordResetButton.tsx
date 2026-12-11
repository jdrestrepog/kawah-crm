import { useMutation } from '@tanstack/react-query';
import { Copy, KeyRound, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { createPasswordResetLink } from '../api/password-api';
import { passwordResetUrl, passwordResetWhatsAppUrl } from '../schemas/invitation-schemas';

/**
 * Configuración → Usuarios: el administrador genera un enlace para que una
 * persona de su equipo cree una contraseña nueva (sirve una vez, 24 horas).
 */
export function PasswordResetButton({ userId, fullName }: { userId: string; fullName: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const create = useMutation({
    mutationFn: async () =>
      passwordResetUrl(window.location.origin, await createPasswordResetLink(userId)),
    onSuccess: setUrl,
  });

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        disabled={create.isPending}
        title={`Enlace para que ${fullName} cree una contraseña nueva`}
        onClick={() => {
          setCopied(false);
          create.mutate();
        }}
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        Restablecer contraseña
      </Button>
      {create.isError && (
        <span role="alert" className="text-xs text-state-lost">
          {create.error.message}
        </span>
      )}
      <Dialog
        open={Boolean(url)}
        onClose={() => setUrl(null)}
        title={`Nueva contraseña para ${fullName}`}
        description="Sirve una sola vez y vence en 24 horas. Los enlaces anteriores dejan de servir."
      >
        {url && (
          <div className="space-y-4">
            <code className="block rounded-control bg-muted p-3 text-xs break-all text-foreground">
              {url}
            </code>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copied ? 'Copiado' : 'Copiar enlace'}
              </Button>
              <a
                href={passwordResetWhatsAppUrl(fullName, url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Enviar por WhatsApp
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
