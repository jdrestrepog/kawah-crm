#!/usr/bin/env node
/**
 * Sube out/final/* al bucket público "ayuda-videos" (sobrescribe).
 * Requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Solo DEV o local por
 * ahora; para PROD se agregará su referencia cuando exista.
 */
import { createClient } from '@supabase/supabase-js';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_REFS = ['renzycqlupsaohlkedgb'];
const TYPES = { '.webm': 'video/webm', '.mp4': 'video/mp4', '.png': 'image/png' };

const url = process.env.SUPABASE_URL ?? '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(url)?.[1];
if (!key || !(ALLOWED_REFS.includes(ref ?? '') || /^http:\/\/(127\.0\.0\.1|localhost)/.test(url))) {
  console.error('Faltan credenciales o el proyecto no está permitido.');
  process.exit(1);
}

const dir = join(dirname(fileURLToPath(import.meta.url)), 'out', 'final');
const db = createClient(url, key, { auth: { persistSession: false } });
for (const file of readdirSync(dir).filter((f) => TYPES[extname(f)])) {
  const { error } = await db.storage.from('ayuda-videos').upload(file, readFileSync(join(dir, file)), {
    contentType: TYPES[extname(file)],
    cacheControl: '3600',
    upsert: true,
  });
  console.log(`${error ? '✗' : '✓'} ${file}${error ? ` — ${error.message}` : ''}`);
}
