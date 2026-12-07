import { QueryClient } from '@tanstack/react-query';

/**
 * QueryClient único de la app.
 * - staleTime 30 s: las listas no se recargan en cada cambio de pantalla.
 * - retry 1: un reintento ante fallos de red; los errores de RLS no mejoran reintentando.
 * - refetchOnWindowFocus: al volver a la pestaña se ven los cambios del equipo.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});
