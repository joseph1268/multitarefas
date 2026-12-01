// Página em modo real, com o Apps Script simulado. Uso: node manicure/tests/page.live.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(require('node:child_process').execSync('npm root -g').toString().trim() + '/playwright'); }

const URL_SCRIPT = 'https://script.test/exec';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .replace("const SCRIPT_URL = '';", `const SCRIPT_URL = '${URL_SCRIPT}';`);
const logo = readFileSync(new URL('../logo.jpg', import.meta.url));
const CONFIG = {
  servicos: [
    { id: 'mao', nome: 'Mão', minutos: 40, preco: 30 },
    { id: 'pe-e-mao', nome: 'Pé e mão', minutos: 80, preco: 60 },
  ],
  diasAbertos: [0, 1, 2, 3, 4, 5, 6], abre: '09:00', fecha: '18:00', diasAFrente: 30,
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir(browser, { atrasoConfig = 0, atrasoHoras = () => 0, posts = [] } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo' });
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.route('https://mimo.test/**', (r) => r.request().url().endsWith('logo.jpg')
    ? r.fulfill({ body: logo, contentType: 'image/jpeg' })
    : r.fulfill({ body: html, contentType: 'text/html' }));
  await page.route(`${URL_SCRIPT}**`, async (r) => {
    const req = r.request(), u = new URL(req.url());
    const json = (o) => r.fulfill({ body: JSON.stringify(o), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
    if (req.method() === 'POST') { posts.push(JSON.parse(req.postData())); return json({ ok: true }); }
    if (!u.searchParams.get('data')) { await espera(atrasoConfig); return json({ ok: true, config: CONFIG }); }
    await espera(atrasoHoras(u.searchParams));
    // cada (dia, serviço) tem um primeiro horário diferente, para detectar mistura
    const tag = u.searchParams.get('servico') === 'mao' ? '09' : '10';
    return json({ ok: true, horarios: [`${tag}:00`, `${tag}:20`] });
  });
  await page.goto('https://mimo.test/manicure/index.html');
  return { page, erros };
}

const browser = await pw.chromium.launch();
const falhas = [];
async function caso(nome, fn) {
  try { await fn(); console.log('ok -', nome); } catch (e) { falhas.push(nome); console.log('FALHOU -', nome, '\n  ', e.message.split('\n')[0]); }
}

await caso('mostra "Carregando" enquanto a configuração chega', async () => {
  const { page } = await abrir(browser, { atrasoConfig: 1500 });
  await page.getByText('Carregando os serviços').waitFor({ timeout: 1000 });
  await page.getByRole('radio', { name: /Pé e mão/ }).waitFor();
  assert.equal(await page.getByText('Carregando os serviços').count(), 0);
  await page.close();
});

await caso('trocar de serviço depois do horário não quebra e pede novo horário', async () => {
  const posts = [];
  const { page, erros } = await abrir(browser, { posts });
  await page.getByRole('radio', { name: /Pé e mão/ }).click();
  await page.locator('[data-dia]:not([disabled])').nth(1).click();
  await page.locator('[data-hora]').first().click();
  await page.getByRole('radio', { name: /^Mão/ }).click();
  await page.locator('[data-hora]').first().waitFor();
  assert.equal(await page.locator('#etapa-dados').isVisible(), false, 'etapa de dados deveria sumir');
  await page.locator('[data-hora]').first().click();
  await page.getByLabel('Seu nome').fill('Maria');
  await page.getByLabel('WhatsApp').fill('11987654321');
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await page.getByText('Agendamento confirmado').waitFor();
  assert.equal(posts.length, 1);
  assert.equal(posts[0].servico, 'mao');
  assert.equal(posts[0].hora, '09:00');
  assert.deepEqual(erros, []);
  await page.close();
});

await caso('telefone colado com +55 vira (11) 98765-4321', async () => {
  const { page } = await abrir(browser);
  await page.getByRole('radio', { name: /Pé e mão/ }).click();
  await page.locator('[data-dia]:not([disabled])').nth(1).click();
  await page.locator('[data-hora]').first().click();
  await page.getByLabel('WhatsApp').fill('+55 11 98765-4321');
  await page.getByLabel('WhatsApp').dispatchEvent('input');
  assert.equal(await page.getByLabel('WhatsApp').inputValue(), '(11) 98765-4321');
  await page.close();
});

await caso('resposta atrasada de outro serviço não se mistura aos horários', async () => {
  // a busca do serviço "Pé e mão" demora; a de "Mão" chega antes
  const { page } = await abrir(browser, { atrasoHoras: (p) => p.get('servico') === 'pe-e-mao' ? 1200 : 0 });
  await page.getByRole('radio', { name: /Pé e mão/ }).click();
  await page.locator('[data-dia]:not([disabled])').nth(1).click();
  await page.getByRole('radio', { name: /^Mão/ }).click();
  await espera(1700);
  const horas = await page.locator('[data-hora]').allTextContents();
  assert.deepEqual(horas, ['09:00', '09:20']);
  await page.close();
});

await browser.close();
if (falhas.length) { console.log(`${falhas.length} falha(s)`); process.exit(1); }
console.log('live ok');
