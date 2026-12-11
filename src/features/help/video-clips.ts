/**
 * Catálogo de videos de la ayuda (H-08). Lo usan las guías (bloque
 * ```kawah-video) y el script de grabación (scripts/demo/record-videos.spec.ts).
 * Los archivos viven en el bucket público "ayuda-videos" de Supabase Storage:
 * <nombre>.webm, <nombre>.mp4 y <nombre>.webp (portada).
 */
export const VIDEO_CLIPS = {
  'hoy-whatsapp': 'De Hoy a WhatsApp y de vuelta a "Sí, se envió"',
  'hoy-equipo-confirmar': 'Confirmar una cita de mañana desde Hoy → Equipo',
  'registrar-autorizacion': 'Registrar la autorización de WhatsApp de un cliente',
  'convertir-lead': 'Convertir un lead en cliente',
  'ganar-y-recompra': 'Ganar una oportunidad y programar la recompra',
  'segmento-vista-previa': 'Crear un segmento y ver cuántos lo recibirán',
  'campana-activar-y-cola': 'Activar una campaña y enviar desde la cola',
  'formulario-web': 'Crear un formulario web y copiar el enlace',
  'marca-completar': 'Completar la marca de la empresa',
  'recordatorios-configurar': 'Encender un recordatorio y elegir su plantilla',
  'importar-csv': 'Importar clientes desde un CSV',
  'reportes-lunes': 'Revisar los reportes de la semana',
} as const;

export type VideoClipName = keyof typeof VIDEO_CLIPS;

export const VIDEO_BUCKET = 'ayuda-videos';

export function isVideoClipName(name: string): name is VideoClipName {
  return Object.prototype.hasOwnProperty.call(VIDEO_CLIPS, name);
}

/** URL pública de un archivo del clip en Supabase Storage. */
export function videoClipUrl(
  supabaseUrl: string,
  name: VideoClipName,
  ext: 'webm' | 'mp4' | 'webp',
): string {
  return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${VIDEO_BUCKET}/${name}.${ext}`;
}
