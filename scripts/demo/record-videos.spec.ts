import { test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIDEO_CLIPS, type VideoClipName } from '../../src/features/help/video-clips';

/**
 * Graba los 12 clips de la ayuda con los usuarios demo de "Café Demo".
 * Antes de grabar: node scripts/demo/seed-demo.mjs (deja los datos frescos).
 * Salida: scripts/demo/out/raw/*.webm y out/manifest.json (lo procesa
 * process-videos.mjs).
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out');
const RAW = join(OUT, 'raw');
const SIZE = { width: 1280, height: 800 };
mkdirSync(RAW, { recursive: true });

type Role = 'admin' | 'sales' | 'assistant';

function demoEnv(): Record<string, string> {
  const text = readFileSync(join(HERE, '../../.env.demo.local'), 'utf8');
  return Object.fromEntries(
    text
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}
const ENV = demoEnv();
const EMAIL: Record<Role, string> = {
  admin: ENV.DEMO_ADMIN_EMAIL,
  sales: ENV.DEMO_SALES_EMAIL,
  assistant: ENV.DEMO_ASSISTANT_EMAIL,
};

const manifest: { name: VideoClipName; file: string; start: number }[] = [];

/** Cursor visible (Playwright no graba el del sistema) y sin abrir WhatsApp real. */
const INIT_SCRIPT = `
  window.open = () => null;
  window.addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = '__demo_cursor';
    Object.assign(c.style, { position: 'fixed', zIndex: 2147483647, width: '22px', height: '22px',
      marginLeft: '-4px', marginTop: '-2px', pointerEvents: 'none', left: '-50px', top: '-50px',
      transition: 'transform 120ms ease' });
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9-7 2-3 7z" fill="#1D1D1F" stroke="#fff" stroke-width="1.5"/></svg>';
    document.body.appendChild(c);
    document.addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    document.addEventListener('mousedown', () => { c.style.transform = 'scale(0.8)'; }, true);
    document.addEventListener('mouseup', () => { c.style.transform = 'scale(1)'; }, true);
  });
`;

async function storageFor(browser: Browser, role: Role): Promise<string> {
  const file = join(OUT, `state-${role}.json`);
  const context = await browser.newContext({ viewport: SIZE });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByPlaceholder('nombre@empresa.com').fill(EMAIL[role]);
  await page.getByPlaceholder('••••••••').fill(ENV.DEMO_PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.getByRole('heading', { name: 'Hoy', level: 1 }).waitFor({ timeout: 30_000 });
  await context.storageState({ path: file });
  await context.close();
  return file;
}

/** Mueve el cursor despacio hasta el elemento y hace clic. */
async function click(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
  await page.waitForTimeout(250);
  await target.click();
  await page.waitForTimeout(600);
}

async function type(page: Page, target: Locator, text: string) {
  await click(page, target);
  await target.fill('');
  await target.pressSequentially(text, { delay: 45 });
  await page.waitForTimeout(300);
}

/** Simula volver de WhatsApp al CRM para que aparezca "¿Se envió?". */
async function backFromWhatsApp(page: Page) {
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
}

async function record(
  browser: Browser,
  role: Role,
  name: VideoClipName,
  path: string,
  steps: (page: Page) => Promise<void>,
) {
  const created = Date.now();
  const context: BrowserContext = await browser.newContext({
    storageState: states[role],
    viewport: SIZE,
    recordVideo: { dir: RAW, size: SIZE },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  await context.addInitScript(INIT_SCRIPT);
  const page = await context.newPage();
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.mouse.move(640, 420);
  await page.waitForTimeout(700);
  const start = (Date.now() - created) / 1000;
  await steps(page);
  await page.waitForTimeout(1500);
  const video = page.video();
  await context.close();
  if (video) manifest.push({ name, file: await video.path(), start });
}

const states = {} as Record<Role, string>;

test.beforeAll(async ({ browser }) => {
  for (const role of ['admin', 'sales', 'assistant'] as Role[]) {
    states[role] = await storageFor(browser, role);
  }
});

test.afterAll(() => {
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
});

test.describe.configure({ mode: 'serial' });

test('hoy-whatsapp', async ({ browser }) => {
  await record(browser, 'sales', 'hoy-whatsapp', '/', async (page) => {
    await click(page, page.getByRole('button', { name: 'Felicitar' }).first());
    await page.getByRole('button', { name: 'Abrir WhatsApp' }).waitFor();
    await page.waitForTimeout(1200);
    await click(page, page.getByRole('button', { name: 'Abrir WhatsApp' }));
    await backFromWhatsApp(page);
    await click(page, page.getByRole('button', { name: 'Sí, se envió' }));
  });
});

test('hoy-equipo-confirmar', async ({ browser }) => {
  await record(browser, 'assistant', 'hoy-equipo-confirmar', '/?tab=equipo', async (page) => {
    await click(page, page.getByRole('button', { name: 'Confirmar' }).first());
    await page.waitForTimeout(1200);
    await click(page, page.getByRole('button', { name: 'Abrir WhatsApp' }));
    await backFromWhatsApp(page);
    await click(page, page.getByRole('button', { name: 'Sí, se envió' }));
  });
});

test('registrar-autorizacion', async ({ browser }) => {
  await record(browser, 'sales', 'registrar-autorizacion', '/leads', async (page) => {
    const row = page.getByRole('listitem').filter({ hasText: 'Valentina' });
    await click(page, row.getByRole('button', { name: 'Registrar autorización' }));
    await click(page, page.getByLabel('¿Cómo lo autorizó?'));
    await page.getByLabel('¿Cómo lo autorizó?').selectOption('whatsapp');
    await click(page, page.getByRole('checkbox'));
    await click(page, page.getByRole('button', { name: 'Registrar', exact: true }));
  });
});

test('convertir-lead', async ({ browser }) => {
  await record(browser, 'sales', 'convertir-lead', '/leads', async (page) => {
    const status = page.getByRole('combobox', { name: 'Estado de Mariana López' });
    await click(page, status);
    await status.selectOption('convert');
    await page.waitForTimeout(600);
    await type(page, page.getByLabel('Valor estimado (COP)'), '950000');
    await click(page, page.getByRole('button', { name: 'Convertir', exact: true }));
  });
});

test('ganar-y-recompra', async ({ browser }) => {
  await record(browser, 'sales', 'ganar-y-recompra', '/oportunidades', async (page) => {
    const move = page.getByRole('combobox', {
      name: 'Mover Café y máquinas para el lobby a otra etapa',
    });
    await click(page, move);
    await move.selectOption({ label: 'Ganado' });
    await page.getByText('¡Ganada! ¿Programar recompra?').waitFor();
    await page.waitForTimeout(900);
    await click(page, page.getByLabel('Repetir'));
    await page.getByLabel('Repetir').selectOption('30');
    await click(page, page.getByRole('button', { name: 'Programar', exact: true }));
  });
});

test('segmento-vista-previa', async ({ browser }) => {
  await record(
    browser,
    'admin',
    'segmento-vista-previa',
    '/campanas?tab=segmentos',
    async (page) => {
      await click(page, page.getByRole('button', { name: 'Nuevo segmento' }));
      await type(page, page.getByLabel('Nombre'), 'Clientes VIP de Medellín');
      await click(page, page.getByLabel('A quién'));
      await page.getByLabel('A quién').selectOption('contact');
      await type(page, page.getByLabel('Con alguna de estas etiquetas'), 'vip');
      await page.keyboard.press('Enter');
      await page.getByText('personas recibirían la campaña').waitFor();
      await page.waitForTimeout(1500);
      await click(page, page.getByRole('button', { name: 'Guardar segmento' }));
    },
  );
});

test('campana-activar-y-cola', async ({ browser }) => {
  await record(browser, 'admin', 'campana-activar-y-cola', '/campanas', async (page) => {
    await click(page, page.getByRole('link', { name: /Promo de temporada/ }));
    await click(page, page.getByRole('button', { name: 'Activar', exact: true }));
    await page.getByText('personas entran a la cola').waitFor();
    await page.waitForTimeout(1000);
    await click(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Activar', exact: true }),
    );
    await click(page, page.getByRole('button', { name: 'Ir a la cola' }));
    await page.getByRole('button', { name: 'Abrir WhatsApp' }).waitFor();
    await page.waitForTimeout(1200);
    await click(page, page.getByRole('button', { name: 'Abrir WhatsApp' }));
    await backFromWhatsApp(page);
    await click(page, page.getByRole('button', { name: 'Sí, se envió' }));
  });
});

test('formulario-web', async ({ browser }) => {
  await record(
    browser,
    'admin',
    'formulario-web',
    '/configuracion?tab=formularios',
    async (page) => {
      await click(page, page.getByRole('button', { name: 'Nuevo formulario' }));
      await type(page, page.getByLabel('Nombre interno'), 'Feria de cafés');
      await type(page, page.getByLabel('Título'), 'Pide tu muestra gratis');
      await click(page, page.getByLabel('Responsable de los leads'));
      await page
        .getByLabel('Responsable de los leads')
        .selectOption({ label: 'Andrés Ríos (demo)' });
      await click(page, page.getByRole('button', { name: 'Crear formulario' }));
      await click(page, page.getByRole('button', { name: 'Copiar enlace' }).first());
    },
  );
});

test('marca-completar', async ({ browser }) => {
  await record(browser, 'admin', 'marca-completar', '/configuracion?tab=marca', async (page) => {
    await type(page, page.getByLabel(/Nombre comercial/), 'Café Demo');
    await type(page, page.getByLabel(/WhatsApp/), '3005550000');
    await type(page, page.getByLabel(/política/i), 'https://example.com/privacidad');
    await click(page, page.getByRole('button', { name: 'Guardar marca' }));
  });
});

test('recordatorios-configurar', async ({ browser }) => {
  await record(
    browser,
    'admin',
    'recordatorios-configurar',
    '/configuracion?tab=recordatorios',
    async (page) => {
      const select = page.getByLabel('Plantilla para Cumpleaños de hoy');
      await click(page, select);
      await select.selectOption({ label: 'Cumpleaños' });
      const toggle = page.getByRole('checkbox', { name: 'Encendido' }).nth(1);
      await click(page, toggle);
      await click(page, toggle);
    },
  );
});

test('importar-csv', async ({ browser }) => {
  const csv = join(OUT, 'clientes-demo.csv');
  writeFileSync(
    csv,
    'first_name,last_name,phone,city\nSofía,Henao,3003330001,Medellín\nTomás,Gil,3003330002,Envigado\nLucía,Mora,3003330003,Sabaneta\n',
  );
  await record(browser, 'admin', 'importar-csv', '/datos', async (page) => {
    await click(page, page.getByRole('button', { name: 'Leads', exact: true }));
    await page.locator('input[type="file"]').setInputFiles(csv);
    const confirm = page.getByRole('button', { name: /Importar \d+ registros/ });
    await confirm.waitFor();
    await page.waitForTimeout(1200);
    await click(page, confirm);
  });
});

test('reportes-lunes', async ({ browser }) => {
  await record(browser, 'admin', 'reportes-lunes', '/reportes', async (page) => {
    await page.waitForTimeout(1500);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 320);
      await page.waitForTimeout(900);
    }
  });
});

test('catálogo completo', () => {
  // Falla si un clip del catálogo no tiene recorrido en este archivo
  const recorded = new Set(manifest.map((m) => m.name));
  const missing = Object.keys(VIDEO_CLIPS).filter((n) => !recorded.has(n as VideoClipName));
  if (missing.length) throw new Error(`Clips sin grabar: ${missing.join(', ')}`);
});
