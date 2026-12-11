import { z } from 'zod';

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 40;

/** Igual que private.normalize_tags: minúsculas, sin espacios sobrantes, sin repetidas. */
export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().slice(0, MAX_TAG_LENGTH);
}

export function addTag(tags: string[], raw: string): string[] {
  const tag = normalizeTag(raw);
  if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) return tags;
  return [...tags, tag];
}

/** Campo de etiquetas para los esquemas de formularios (RF-44). */
export const tagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH, `Máximo ${MAX_TAG_LENGTH} caracteres`))
  .max(MAX_TAGS, `Máximo ${MAX_TAGS} etiquetas`);
