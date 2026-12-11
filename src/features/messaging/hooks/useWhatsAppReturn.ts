import { useCallback, useEffect, useState } from 'react';
import { buildWhatsAppUrl } from '../render-template';

/**
 * Abre WhatsApp en otra pestaña y avisa cuando la persona vuelve al CRM,
 * para preguntarle si el mensaje se envió (WhatsApp asistido, RF-35).
 */
export function useWhatsAppReturn() {
  const [awaitingReturn, setAwaitingReturn] = useState(false);
  const [returned, setReturned] = useState(false);

  useEffect(() => {
    if (!awaitingReturn) return;
    function onReturn() {
      if (document.visibilityState === 'visible') {
        setAwaitingReturn(false);
        setReturned(true);
      }
    }
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
    };
  }, [awaitingReturn]);

  /** Devuelve false si el teléfono no sirve para WhatsApp. */
  const openWhatsApp = useCallback((phone: string | null | undefined, text: string): boolean => {
    const url = buildWhatsAppUrl(phone, text);
    if (!url) return false;
    window.open(url, '_blank', 'noopener,noreferrer');
    setReturned(false);
    setAwaitingReturn(true);
    return true;
  }, []);

  const reset = useCallback(() => {
    setAwaitingReturn(false);
    setReturned(false);
  }, []);

  return { openWhatsApp, returned, reset };
}
