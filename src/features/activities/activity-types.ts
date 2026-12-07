import { Calendar, Mail, MapPin, MessageCircle, Phone, StickyNote, type LucideIcon } from 'lucide-react';
import type { ActivityType } from '@/lib/db';

export const ACTIVITY_TYPES: { value: ActivityType; label: string; icon: LucideIcon }[] = [
  { value: 'call', label: 'Llamada', icon: Phone },
  { value: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { value: 'visit', label: 'Visita', icon: MapPin },
  { value: 'meeting', label: 'Reunión', icon: Calendar },
  { value: 'email', label: 'Correo', icon: Mail },
  { value: 'note', label: 'Nota', icon: StickyNote },
];

export function activityTypeMeta(type: ActivityType) {
  return ACTIVITY_TYPES.find((t) => t.value === type) ?? ACTIVITY_TYPES[ACTIVITY_TYPES.length - 1];
}
