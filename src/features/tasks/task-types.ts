import type { TaskType } from '@/lib/db';

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  call: 'Llamada',
  whatsapp: 'WhatsApp',
  meeting: 'Reunión',
  demo: 'Demostración',
  other: 'Otro',
  repurchase: 'Recompra',
  recommendation: 'Recomendación',
};

/** Recompras y recomendaciones: se trabajan en "Hoy" como recordatorios, no como tareas. */
export const FOLLOWUP_TASK_TYPES = ['repurchase', 'recommendation'] as const satisfies TaskType[];
export type FollowupType = (typeof FOLLOWUP_TASK_TYPES)[number];

/** Tipos que se eligen al crear una tarea común. */
export const AGENDA_TASK_TYPES = [
  'call',
  'whatsapp',
  'meeting',
  'demo',
  'other',
] as const satisfies TaskType[];

export function isFollowupType(type: TaskType): type is FollowupType {
  return (FOLLOWUP_TASK_TYPES as readonly TaskType[]).includes(type);
}
