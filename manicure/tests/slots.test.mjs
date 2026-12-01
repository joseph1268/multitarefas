import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';

// Rodar com TZ=America/Sao_Paulo. 2026-12-01 é terça; 2026-12-07 é segunda.
const gs = loadGs();
const AGORA = new Date('2026-11-30T08:00:00'); // segunda de manhã, véspera
const d = (s) => new Date(s);

test('serviços de exemplo estão configurados', () => {
  assert.equal(gs.servicoPorId('pe-e-mao').minutos, 80);
  assert.equal(gs.servicoPorId('pe-e-mao').nome, 'Pé e mão');
  assert.equal(gs.servicoPorId('nao-existe'), null);
});

test('segunda-feira é dia fechado', () => {
  assert.equal(gs.dataValida('2026-12-07', AGORA), false);
});

test('terça é dia aberto', () => {
  assert.equal(gs.dataValida('2026-12-01', AGORA), true);
});

test('data além de 30 dias é recusada', () => {
  // 30/11 + 31 dias = 31/12 (quinta)
  assert.equal(gs.dataValida('2026-12-31', AGORA), false);
  assert.equal(gs.dataValida('2026-12-30', AGORA), true);
});

test('data no passado é recusada', () => {
  assert.equal(gs.dataValida('2026-11-28', AGORA), false);
});

test('data malformada é recusada', () => {
  assert.equal(gs.dataValida('amanha', AGORA), false);
});

test('dia livre, 40 min: de 09:00 até 17:20', () => {
  const h = gs.horariosLivres('2026-12-01', 40, [], AGORA);
  assert.equal(h[0], '09:00');
  assert.equal(h.at(-1), '17:20');
  assert.equal(h.length, 26); // (17:20 − 09:00) / 20 + 1
});

test('serviço de 80 min não ultrapassa as 18:00', () => {
  const h = gs.horariosLivres('2026-12-01', 80, [], AGORA);
  assert.equal(h.at(-1), '16:40');
  assert.ok(!h.includes('17:00'));
});

test('horário ocupado bloqueia sobreposições', () => {
  const ocup = [{ inicio: d('2026-12-01T10:00:00'), fim: d('2026-12-01T11:00:00') }];
  const h = gs.horariosLivres('2026-12-01', 40, ocup, AGORA);
  for (const x of ['09:40', '10:00', '10:20', '10:40']) assert.ok(!h.includes(x), x);
  assert.ok(h.includes('09:00'));
  assert.ok(h.includes('09:20'));
  assert.ok(h.includes('11:00'));
});

test('hoje: horários que já passaram não aparecem', () => {
  const h = gs.horariosLivres('2026-12-01', 40, [], d('2026-12-01T13:05:00'));
  assert.equal(h[0], '13:20');
});

test('dia inválido não tem horários', () => {
  assert.deepEqual([...gs.horariosLivres('2026-12-07', 40, [], AGORA)], []);
});
