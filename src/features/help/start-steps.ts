import type { StartProgress } from './api/start-progress-api';

export interface StartStep {
  key: keyof StartProgress;
  title: string;
  text: string;
  href: string;
  action: string;
}

/** Pasos de "Empieza en 30 minutos" (H-07). El texto largo vive en empieza.md. */
export const START_STEPS: StartStep[] = [
  {
    key: 'brand',
    title: 'Tu marca',
    text: 'Nombre comercial, WhatsApp y política de datos. Sin esto no se envía publicidad.',
    href: '/configuracion?tab=marca',
    action: 'Ir a Configuración → Marca',
  },
  {
    key: 'team',
    title: 'Tu equipo',
    text: 'Invita a cada persona con su rol: le envías un enlace por WhatsApp y ella elige su contraseña.',
    href: '/configuracion?tab=usuarios',
    action: 'Ir a Usuarios y permisos',
  },
  {
    key: 'templates',
    title: 'Tus plantillas',
    text: 'Revisa las plantillas de ejemplo y cámbiales el tono a tu estilo.',
    href: '/configuracion?tab=plantillas',
    action: 'Ir a Plantillas',
  },
  {
    key: 'clients',
    title: 'Tus clientes',
    text: 'Al menos 10 leads o cuentas: impórtalos desde un CSV.',
    href: '/datos',
    action: 'Ir a Importar / Exportar',
  },
  {
    key: 'form',
    title: 'Tu formulario web',
    text: 'Crea uno y pon el enlace en tu Instagram.',
    href: '/configuracion?tab=formularios',
    action: 'Ir a Formularios',
  },
  {
    key: 'whatsapp',
    title: 'Tu primer WhatsApp',
    text: 'Abre un lead, pulsa WhatsApp, elige una plantilla y envía.',
    href: '/leads',
    action: 'Ir a Leads',
  },
];
