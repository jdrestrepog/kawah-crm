import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { markDoNotContact, whatsappKeys } from '../api/whatsapp-api';

/**
 * Botón "No contactar" en un clic (RF-43, spec v0.4).
 * Marca consentimiento `denied` en WhatsApp y registra fecha/autor en el historial inmutable.
 */
export function DoNotContactButton({
  subjectType,
  subjectId,
}: {
  subjectType: 'lead' | 'contact';
  subjectId: string;
}) {
  const queryClient = useQueryClient();
  const [done, setDone] = useState(false);

  const mut = useMutation({
    mutationFn: () => markDoNotContact({ type: subjectType, id: subjectId }),
    onSuccess: () => {
      setDone(true);
      void queryClient.invalidateQueries({ queryKey: whatsappKeys.all });
    },
  });

  if (done) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-state-lost/10 px-2.5 py-1 text-[11px] font-medium text-state-lost">
        <Ban className="h-3 w-3" />
        No contactar
      </span>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={mut.isPending}
      title="Marcar como No contactar (excluye de mensajes publicitarios)"
      onClick={() => mut.mutate()}
    >
      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
      No contactar
    </Button>
  );
}
