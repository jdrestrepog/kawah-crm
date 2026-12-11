#!/usr/bin/env node
/**
 * Recorta y comprime los clips grabados (out/raw + out/manifest.json) a
 * out/final/<nombre>.webm, .mp4 y .png (portada). Requiere ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');
const FINAL = join(OUT, 'final');
mkdirSync(FINAL, { recursive: true });

const manifest = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8'));
const ffmpeg = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const kb = (file) => `${Math.round(statSync(file).size / 1024)} KB`;

for (const { name, file, start } of manifest) {
  const ss = Math.max(0, start - 0.2).toFixed(2);
  const webm = join(FINAL, `${name}.webm`);
  const mp4 = join(FINAL, `${name}.mp4`);
  const poster = join(FINAL, `${name}.png`);
  // Escala a 1280 de ancho, 24 fps, sin audio.
  const filter = 'fps=24,scale=1280:-2:flags=lanczos';
  ffmpeg(['-ss', ss, '-i', file, '-vf', filter, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-row-mt', '1', '-deadline', 'good', webm]);
  ffmpeg(['-ss', ss, '-i', file, '-vf', filter, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  ffmpeg(['-ss', (Number(ss) + 0.3).toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=1280:-2', '-compression_level', '9', poster]);
  console.log(`${name.padEnd(26)} webm ${kb(webm).padStart(7)}  mp4 ${kb(mp4).padStart(7)}  png ${kb(poster)}`);
}
