/**
 * Graba una demostración local, reproducible y no persistente del editor visual.
 *
 * Requisitos:
 *   - `npm run dev` ya activo en localhost:4321 (usa el servidor del usuario).
 *   - Google Chrome instalado (ruta configurable con DEMO_CHROME).
 *
 * La ficha se abre solo para inicializar el editor y el texto de demostración
 * nunca se guarda: Playwright cierra el navegador sin pulsar Guardar.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = process.cwd();
const salida = path.join(root, 'artifacts');
const chrome = process.env.DEMO_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = process.env.DEMO_URL || 'http://localhost:4321/admin/?ficha=cuarteta-caperucita-el-malo-del-cuento';

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function mover(page, x, y, ms = 450) {
  const actual = await page.evaluate(() => ({ x: window.__demoMouseX || 960, y: window.__demoMouseY || 540 }));
  await page.mouse.move(x, y, { steps: Math.max(8, Math.round(ms / 18)) });
  // `mousemove` registra la posición; este pequeño descanso evita saltos entre acciones.
  await esperar(Math.max(35, Math.min(120, ms / 5)));
  return actual;
}

async function clic(page, x, y, ms = 280) {
  await mover(page, x, y, ms);
  await page.mouse.down();
  await esperar(70);
  await page.mouse.up();
  await esperar(160);
}

async function metricas(page) {
  return page.locator('#editor').evaluate((e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return {
      x: r.left,
      y: r.top,
      paddingLeft: Number.parseFloat(s.paddingLeft) || 14,
      paddingTop: Number.parseFloat(s.paddingTop) || 12,
      char: (document.querySelector('#regla').offsetLeft - 14) / 55,
      line: Number.parseFloat(s.lineHeight) || 20,
    };
  });
}

function punto(m, linea, columna) {
  return {
    x: Math.round(m.x + m.paddingLeft + m.char * (columna + 0.7)),
    y: Math.round(m.y + m.paddingTop + m.line * (linea + 0.56)),
  };
}

async function titulo(page, texto, detalle) {
  await page.evaluate(({ texto, detalle }) => {
    const caja = document.querySelector('#demo-titulo');
    caja.querySelector('strong').textContent = texto;
    caja.querySelector('span').textContent = detalle;
    caja.classList.remove('sale');
    void caja.offsetWidth;
    caja.classList.add('entra');
  }, { texto, detalle });
  await esperar(550);
}

async function ocultarTitulo(page) {
  await page.evaluate(() => document.querySelector('#demo-titulo')?.classList.add('sale'));
}

async function cerrarAvisoVideo(page) {
  await page.evaluate(() => document.querySelector('#aviso .cerrar')?.click());
}

async function prepararPlano(page) {
  await page.evaluate(() => {
    document.documentElement.classList.add('demo-video');
    const style = document.createElement('style');
    style.textContent = `
      .demo-video body > header { min-height:54px; }
      .demo-video body > header .barra, .demo-video #quien, .demo-video #nota-local,
      .demo-video #datos, .demo-video .tabs, .demo-video .pane[data-pane="der"],
      .demo-video #pie { display:none !important; }
      .demo-video #cols { grid-template-columns:1fr !important; }
      .demo-video #vista-editor { background:#e5e5e5; }
      .demo-video #aviso { display:none !important; }
      .demo-video .pane[data-pane="cen"] { border-right:0; }
      #demo-titulo { position:fixed; z-index:1000; top:72px; right:28px; width:430px;
        border:2px solid #000; box-shadow:4px 4px 0 #000; background:#fff; padding:11px 14px;
        font:700 13px/1.25 'Roboto Mono',monospace; text-transform:uppercase; letter-spacing:.05em;
        transform:translateY(-14px); opacity:0; transition:opacity .26s ease, transform .26s ease; }
      #demo-titulo strong { display:block; color:#0044cc; font-size:14px; }
      #demo-titulo span { display:block; color:#333; margin-top:3px; font-size:10.5px; letter-spacing:.02em; }
      #demo-titulo.entra { transform:translateY(0); opacity:1; }
      #demo-titulo.sale { transform:translateY(-14px); opacity:0; }
      #demo-cursor { position:fixed; z-index:1200; width:20px; height:28px; pointer-events:none;
        left:0; top:0; transform:translate(-2px,-2px); filter:drop-shadow(1px 1px 1px rgba(0,0,0,.45)); }
      #demo-cursor::before { content:''; display:block; width:0; height:0;
        border-top:22px solid #fff; border-right:13px solid transparent; filter:drop-shadow(0 0 0 #111); }
      #demo-cursor::after { content:''; position:absolute; left:2px; top:2px; width:0; height:0;
        border-top:17px solid #111; border-right:10px solid transparent; }
      #demo-cursor i { position:absolute; left:3px; top:4px; width:0; height:0;
        border-top:14px solid #fff; border-right:8px solid transparent; z-index:1; }
      #posturas:not([hidden]) { transition:transform .3s ease; transform:scale(1.04); transform-origin:top left; }
    `;
    document.head.append(style);
    document.body.insertAdjacentHTML('beforeend',
      '<div id="demo-titulo" class="sale"><strong></strong><span></span></div>' +
      '<div id="demo-cursor"><i></i></div>');
    const cursor = document.querySelector('#demo-cursor');
    window.__demoMouseX = 960;
    window.__demoMouseY = 540;
    document.addEventListener('mousemove', (event) => {
      window.__demoMouseX = event.clientX;
      window.__demoMouseY = event.clientY;
      cursor.style.left = event.clientX + 'px';
      cursor.style.top = event.clientY + 'px';
    }, true);
    document.querySelector('#cab-meta').textContent = 'DEMO · Copla de prueba';
    document.querySelector('#cols').style.setProperty('--pre-size', '20px');
  });
}

async function escribirCopla(page) {
  const editor = page.locator('#editor');
  await editor.click();
  await editor.press('Control+A');
  const lineas = [
    'Mi                             Sol#m7',
    'Canta la calle de mi barrio cuando llega el compás',
    'La              Mi',
    'y el barrio vuelve a sonar',
  ];
  // Enter acepta una sugerencia de acorde; por eso cerramos el cuadro antes
  // de generar cada salto de línea, igual que haría una persona al escribir.
  for (const [i, linea] of lineas.entries()) {
    await editor.pressSequentially(linea, { delay: 30 });
    await editor.press('Escape');
    if (i < lineas.length - 1) await editor.press('Enter');
  }
  await esperar(1500);
  await cerrarAvisoVideo(page);
}

async function arrastrarAcorde(page) {
  const m = await metricas(page);
  const posiciones = await page.locator('#editor').evaluate((e) => {
    const lineas = e.value.split('\n');
    const linea = lineas.findIndex((texto) => texto.includes('Sol#m7'));
    return {
      linea,
      origen: linea < 0 ? -1 : lineas[linea].indexOf('Sol#m7'),
      destino: lineas[1]?.indexOf('cuando') ?? -1,
    };
  });
  if (posiciones.linea < 0 || posiciones.destino < 0) throw new Error('No se encuentra el acorde para arrastrar.');
  // De «llega» a «cuando»: el recorrido es bastante amplio para que el
  // desplazamiento sea evidente y aún deje el acorde después del futuro corte.
  const origen = punto(m, posiciones.linea, posiciones.origen + 1);
  const destino = punto(m, posiciones.linea, posiciones.destino);
  await mover(page, origen.x, origen.y, 300);
  await page.mouse.down();
  await esperar(90);
  await page.mouse.move(destino.x, destino.y, { steps: 22 });
  await esperar(180);
  await page.mouse.up();
  const movido = await page.locator('#editor').evaluate((e) => {
    const texto = e.value.split('\n')[0] || '';
    return texto.indexOf('Sol#m7');
  });
  if (movido === posiciones.origen) throw new Error('El arrastre no ha cambiado la posición del acorde.');
  await esperar(1900);
}

async function colocarCursor(page, linea, columna) {
  await page.locator('#editor').evaluate((e, p) => {
    const lineas = e.value.split('\n');
    let inicio = 0;
    for (let i = 0; i < p.linea; i++) inicio += lineas[i].length + 1;
    const pos = inicio + Math.min(p.columna, lineas[p.linea].length);
    e.focus();
    e.setSelectionRange(pos, pos);
    e.dispatchEvent(new Event('select', { bubbles: true }));
  }, { linea, columna });
  await esperar(180);
}

async function separarYJuntar(page) {
  // El espacio previo a «barrio» baja la segunda mitad entera, incluido el
  // Sol#m7 ya arrastrado sobre «cuando». Al unir, vuelve a su columna original.
  const corte = await page.locator('#editor').evaluate((e) => e.value.split('\n')[1].indexOf(' barrio'));
  if (corte < 0) throw new Error('No se encuentra el punto de corte de prueba.');
  await colocarCursor(page, 1, corte);
  let caja = await page.locator('#b-separar').boundingBox();
  if (!caja) throw new Error('No se encuentra el botón para separar versos.');
  await clic(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 360);
  await esperar(2200);
  // El verso separado empieza por un espacio. En esa posición «juntar» absorbe
  // el verso entero y recoloca de nuevo los acordes en la línea superior.
  const lineaSeparada = await page.locator('#editor').evaluate((e) =>
    e.value.split('\n').findIndex((linea) => /^\s+barrio cuando llega el compás$/.test(linea)));
  if (lineaSeparada < 0) throw new Error('No se ha encontrado el verso separado de prueba.');
  await colocarCursor(page, lineaSeparada, 0);
  caja = await page.locator('#b-juntar').boundingBox();
  if (!caja) throw new Error('No se encuentra el botón para juntar versos.');
  await clic(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 340);
  await esperar(1800);
}

async function seleccionarPostura(page) {
  const m = await metricas(page);
  // Localizamos «La» tras separar/juntar para no depender de un índice de línea.
  const posLa = await page.locator('#editor').evaluate((e) => {
    const linea = e.value.split('\n').findIndex((texto) => /^\s*La\b/.test(texto));
    return { linea, columna: linea < 0 ? -1 : e.value.split('\n')[linea].indexOf('La') };
  });
  if (posLa.linea < 0) throw new Error('No se ha encontrado el acorde La de prueba.');
  const la = punto(m, posLa.linea, posLa.columna);
  await clic(page, la.x, la.y, 380);
  await page.locator('#posturas:not([hidden])').waitFor({ state: 'visible' });
  await esperar(800);
  const opciones = page.locator('#posturas-lista .postura-item');
  const n = await opciones.count();
  if (n < 2) throw new Error('La demostración necesita al menos dos posturas para La.');
  // Primero se marca una posición y se vuelve a abrir el selector para elegir
  // otra como postura que queda asociada a esta ocurrencia del acorde.
  let caja = await opciones.nth(0).boundingBox();
  if (!caja) throw new Error('No se puede pulsar la primera postura.');
  await clic(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 350);
  await esperar(1000);
  await clic(page, la.x, la.y, 340);
  await page.locator('#posturas:not([hidden])').waitFor({ state: 'visible' });
  await esperar(850);
  caja = await opciones.nth(1).boundingBox();
  if (!caja) throw new Error('No se puede pulsar la segunda postura.');
  await clic(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 350);
  await esperar(1800);
}

async function transponer(page) {
  const boton = page.locator('#b-tono-subir');
  let caja = await boton.boundingBox();
  if (!caja) throw new Error('No se encuentra el botón de transposición.');
  await mover(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 360);
  await boton.evaluate((el) => el.click());
  await esperar(1250);
  caja = await boton.boundingBox();
  if (!caja) throw new Error('No se encuentra el botón de transposición.');
  await mover(page, caja.x + caja.width / 2, caja.y + caja.height / 2, 320);
  await boton.evaluate((el) => el.click());
  await esperar(2200);
  // El aviso sobre la postura es correcto pero no debe tapar el resultado final.
  await cerrarAvisoVideo(page);
}

await mkdir(salida, { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, headless: true });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  recordVideo: { dir: salida, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();

try {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.locator('#vista-editor:not([hidden])').waitFor({ state: 'visible' });
  await prepararPlano(page);
  await mover(page, 960, 540, 1);
  await esperar(1100);

  await titulo(page, '1 · Escritura y reconocimiento', 'Acordes detectados en azul · letra en negro');
  await escribirCopla(page);
  await esperar(850);

  await titulo(page, '2 · Arrastra el acorde', 'Sol#m7 pasa de «llega» a «cuando»');
  await arrastrarAcorde(page);
  await esperar(850);

  await titulo(page, '3 · Separa y une versos', 'Sol#m7 baja con el verso y vuelve al unirlo');
  await separarYJuntar(page);
  await esperar(850);

  await titulo(page, '4 · Elige la digitación', 'Selecciona una postura predeterminada');
  await seleccionarPostura(page);
  await esperar(850);

  await titulo(page, '5 · Transposición global', 'Todos los acordes cambian de tonalidad al instante');
  await transponer(page);
  // Deja el resultado global en pantalla el tiempo suficiente para comparar
  // la tonalidad inicial con la nueva, sin añadir elementos decorativos.
  await esperar(8200);
  await ocultarTitulo(page);
  await esperar(1000);
} finally {
  await context.close();
  await browser.close();
}

console.log('Grabación WebM creada en artifacts/. Convierte el archivo más reciente a MP4 con FFmpeg.');
