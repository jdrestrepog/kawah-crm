import { Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { invitationWhatsAppUrl } from '@/features/users';

export interface AdminLink {
  companyName: string;
  adminName: string;
  email: string;
  url: string;
}

/** Enlace de invitación del administrador inicial: se muestra una sola vez. */
export function AdminLinkDialog({
  link,
  onClose,
}: {
  link: AdminLink | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog
      open={Boolean(link)}
      onClose={() => {
        setCopied(false);
        onClose();
      }}
      title={link ? `Acceso de ${link.companyName}` : 'Acceso'}
      description={link ? `Para ${link.adminName} · ${link.email}` : undefined}
    >
      {link && (
        <div className="space-y-4">
          <p className="text-sm text-foreground">
            Envíale este enlace. Crea su contraseña y entra como administrador. Sirve una sola vez y
            vence en 14 días.
          </p>
          <code className="block rounded-control bg-muted p-3 text-xs break-all text-foreground">
            {link.url}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(link.url).then(() => setCopied(true))
              }
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              {copied ? 'Copiado' : 'Copiar enlace'}
            </Button>
            <a
              href={invitationWhatsAppUrl(link.adminName, link.companyName, link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-[15px] font-semibold text-primary-foreground hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Enviar por WhatsApp
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            Por seguridad no lo volverás a ver. Si se pierde, pulsa otra vez "Enlace del
            administrador" y el anterior dejará de servir.
          </p>
        </div>
      )}
    </Dialog>
  );
}
