/** Genera las capturas locales que acompañan a la publicación de LinkedIn. */
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const salida = 'artifacts/linkedin-capturas';
const base = process.env.CAPTURAS_URL || 'http://localhost:4321';
const chrome = process.env.DEMO_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

await mkdir(salida, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(5000);

async function abrir(ruta) {
  await page.goto(base + ruta, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.querySelectorAll('.aviso-instalar,.aviso-avisos,.ag-panel').forEach((el) => el.setAttribute('hidden', '')));
}

try {
  await abrir('/herramientas/');
  await page.screenshot({ path: `${salida}/01-herramientas.png` });

  await abrir('/afinador-guitarra/');
  await page.screenshot({ path: `${salida}/02-afinador.png` });

  await abrir('/transportar-acordes/');
  await page.getByRole('button', { name: 'Ver ejemplo' }).click();
  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await page.getByRole('button', { name: 'Subir un semitono' }).click();
  await page.screenshot({ path: `${salida}/03-transportador.png` });

  await abrir('/glosario/la/');
  await page.screenshot({ path: `${salida}/04-glosario-la.png` });

  await abrir('/reconocer-acorde/');
  // Do mayor: × 3 2 0 1 0. Se ve el mástil y el acorde identificado.
  await page.locator('button[data-cuerda="1"][data-traste="3"]').click();
  await page.locator('button[data-cuerda="2"][data-traste="2"]').click();
  await page.locator('button[data-cuerda="4"][data-traste="1"]').click();
  await page.locator('button.reconocer__estado[data-estado="3"]').click();
  await page.locator('button.reconocer__estado[data-estado="5"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${salida}/05-reconocedor-do.png` });

  await abrir('/suscribirse/');
  await page.screenshot({ path: `${salida}/06-avisos-whatsapp.png` });
} finally {
  await browser.close();
}

console.log(`Capturas creadas en ${salida}`);
