import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './load-gs.mjs';

// Rodar com TZ=America/Sao_Paulo. 2026-12-01 é terça; 2026-12-07 é segunda.
const AGORA = new Date('2026-11-30T08:00:00');

function ambiente() {
  const eventos = [];
  const agenda = {
    getEvents: (ini, fim) => eventos
      .filter((e) => e.ini < fim && ini < e.fim)
      .map((e) => ({ getStartTime: () => e.ini, getEndTime: () => e.fim, isAllDayEvent: () => !!e.diaTodo })),
    createEvent: (titulo, ini, fim, opts) => { eventos.push({ titulo, ini, fim, opts }); return {}; },
  };
  const gs = loadGs({
    CalendarApp: { getCalendarById: () => agenda, getDefaultCalendar: () => agenda },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  });
  gs.agora_ = () => AGORA; // relógio fixo para os testes
  return { gs, eventos, agenda };
}

const ler = (saida) => JSON.parse(saida.texto);
const post = (gs, corpo) => ler(gs.doPost({ postData: { contents: JSON.stringify(corpo) } }));
const VALIDO = { servico: 'pe-e-mao', data: '2026-12-01', hora: '10:00', nome: 'Maria', telefone: '(11) 98765-4321' };

test('doGet sem data devolve a configuração pública', () => {
  const { gs } = ambiente();
  const r = ler(gs.doGet({ parameter: {} }));
  assert.equal(r.ok, true);
  assert.equal(r.config.servicos.length, 4);
  assert.deepEqual([...r.config.diasAbertos], [2, 3, 4, 5, 6]);
  assert.equal(r.config.abre, '09:00');
  assert.equal(r.config.fecha, '18:00');
  assert.equal(r.config.diasAFrente, 30);
  assert.equal(r.config.calendarId, undefined);
});

test('doGet com data e serviço devolve horários livres', () => {
  const { gs } = ambiente();
  const r = ler(gs.doGet({ parameter: { data: '2026-12-01', servico: 'pe-e-mao' } }));
  assert.equal(r.ok, true);
  assert.equal(r.horarios[0], '09:00');
  assert.equal(r.horarios.at(-1), '16:40');
});

test('doGet com serviço desconhecido falha', () => {
  const { gs } = ambiente();
  const r = ler(gs.doGet({ parameter: { data: '2026-12-01', servico: 'x' } }));
  assert.deepEqual({ ...r }, { ok: false, erro: 'dados_invalidos' });
});

test('doPost válido cria o evento na agenda', () => {
  const { gs, eventos } = ambiente();
  assert.deepEqual({ ...post(gs, VALIDO) }, { ok: true });
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].titulo, 'Pé e mão – Maria');
  assert.equal((eventos[0].fim - eventos[0].ini) / 60000, 80);
  assert.equal(eventos[0].ini.getHours(), 10);
  assert.match(eventos[0].opts.description, /\(11\) 98765-4321/);
  assert.match(eventos[0].opts.description, /Pé e mão/);
});

test('ocupado depois de agendado: o mesmo horário é recusado', () => {
  const { gs, eventos } = ambiente();
  post(gs, VALIDO);
  assert.deepEqual({ ...post(gs, VALIDO) }, { ok: false, erro: 'horario_ocupado' });
  assert.equal(eventos.length, 1);
  const r = ler(gs.doGet({ parameter: { data: '2026-12-01', servico: 'mao' } }));
  assert.ok(!r.horarios.includes('10:00'));
});

test('hora fora da grade é recusada', () => {
  const { gs, eventos } = ambiente();
  assert.equal(post(gs, { ...VALIDO, hora: '10:07' }).erro, 'horario_ocupado');
  assert.equal(eventos.length, 0);
});

for (const [caso, mudanca] of [
  ['nome vazio', { nome: '  ' }],
  ['telefone curto', { telefone: '123' }],
  ['serviço desconhecido', { servico: 'x' }],
  ['nome longo demais', { nome: 'a'.repeat(61) }],
]) {
  test(`dados inválidos (${caso}) não criam evento`, () => {
    const { gs, eventos } = ambiente();
    assert.deepEqual({ ...post(gs, { ...VALIDO, ...mudanca }) }, { ok: false, erro: 'dados_invalidos' });
    assert.equal(eventos.length, 0);
  });
}

test('corpo que não é JSON é recusado', () => {
  const { gs } = ambiente();
  assert.equal(ler(gs.doPost({ postData: { contents: 'oi' } })).erro, 'dados_invalidos');
});

test('segunda-feira é recusada como data inválida', () => {
  const { gs, eventos } = ambiente();
  assert.deepEqual({ ...post(gs, { ...VALIDO, data: '2026-12-07' }) }, { ok: false, erro: 'data_invalida' });
  assert.equal(eventos.length, 0);
});

test('evento de dia inteiro (anotação) não bloqueia os horários', () => {
  const { gs, eventos } = ambiente();
  eventos.push({ titulo: 'Aniversário da Ana', ini: new Date('2026-12-01T00:00:00'), fim: new Date('2026-12-02T00:00:00'), diaTodo: true });
  const r = ler(gs.doGet({ parameter: { data: '2026-12-01', servico: 'mao' } }));
  assert.equal(r.horarios[0], '09:00');
  assert.deepEqual({ ...post(gs, VALIDO) }, { ok: true });
});
