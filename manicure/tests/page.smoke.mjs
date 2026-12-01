// Smoke da página em modo demonstração (SCRIPT_URL vazio). Uso: node manicure/tests/page.smoke.mjs [screenshot.png]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(require('node:child_process').execSync('npm root -g').toString().trim() + '/playwright'); }

const pagina = new URL('../index.html', import.meta.url).href;
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'America/Sao_Paulo' });
const erros = [];
page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
page.on('pageerror', (e) => erros.push(String(e)));

await page.goto(pagina);
await page.getByText('Modo demonstração').waitFor();
await page.getByRole('radio', { name: /Pé e mão/ }).click();
await page.locator('[data-dia]:not([disabled])').nth(1).click(); // não "hoje": pode já ter passado o expediente
await page.locator('[data-hora]').first().click();
await page.getByLabel('Seu nome').fill('Maria Souza');
await page.getByLabel('WhatsApp').fill('11987654321');
await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
await page.getByText('Agendamento confirmado').waitFor();

const larguras = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
assert.ok(larguras[0] <= larguras[1], `rolagem horizontal: ${larguras}`);
assert.deepEqual(erros, []);
if (process.argv[2]) await page.waitForTimeout(700), await page.screenshot({ path: process.argv[2], fullPage: true });
await browser.close();
console.log('smoke ok');
