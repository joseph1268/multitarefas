/**
 * Mimo Nails — agendamento ligado ao Google Agenda.
 *
 * Para mudar serviços, preços ou horários, edite CONFIG e reimplante
 * (Implantar → Gerenciar implantações → editar → Nova versão).
 */
var CONFIG = {
  servicos: [
    { id: 'mao', nome: 'Mão', minutos: 40, preco: 30 },
    { id: 'pe', nome: 'Pé', minutos: 40, preco: 35 },
    { id: 'pe-e-mao', nome: 'Pé e mão', minutos: 80, preco: 60 },
    { id: 'gel', nome: 'Esmaltação em gel', minutos: 60, preco: 70 }
  ],
  diasAbertos: [2, 3, 4, 5, 6], // 0 = domingo … 6 = sábado
  abre: '09:00',
  fecha: '18:00',
  passoMin: 20,
  diasAFrente: 30,
  calendarId: 'primary'
};

function servicoPorId(id) {
  for (var i = 0; i < CONFIG.servicos.length; i++) {
    if (CONFIG.servicos[i].id === id) return CONFIG.servicos[i];
  }
  return null;
}

function minutosDe_(hhmm) {
  var p = hhmm.split(':');
  return Number(p[0]) * 60 + Number(p[1]);
}

function hhmm_(min) {
  var h = Math.floor(min / 60), m = min % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

/** Converte 'AAAA-MM-DD' (+ minutos do dia) em Date no fuso do script, ou null. */
function dataDe_(dataISO, minutos) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dataISO));
  if (!m) return null;
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, minutos || 0);
  if (d.getMonth() !== Number(m[2]) - 1) return null; // ex.: 2026-02-31
  return d;
}

function dataValida(dataISO, agora) {
  var dia = dataDe_(dataISO, 0);
  if (!dia) return false;
  if (CONFIG.diasAbertos.indexOf(dia.getDay()) === -1) return false;
  var hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  var dias = Math.round((dia.getTime() - hoje.getTime()) / 86400000);
  return dias >= 0 && dias <= CONFIG.diasAFrente;
}

/** Horários ('HH:MM') em que cabe um serviço de `minutos` sem sobrepor `ocupados`. */
function horariosLivres(dataISO, minutos, ocupados, agora) {
  var livres = [];
  if (!dataValida(dataISO, agora)) return livres;
  var fecha = minutosDe_(CONFIG.fecha);
  for (var t = minutosDe_(CONFIG.abre); t + minutos <= fecha; t += CONFIG.passoMin) {
    var ini = dataDe_(dataISO, t), fim = dataDe_(dataISO, t + minutos);
    if (ini.getTime() <= agora.getTime()) continue;
    var choca = false;
    for (var i = 0; i < ocupados.length; i++) {
      if (ini < ocupados[i].fim && ocupados[i].inicio < fim) { choca = true; break; }
    }
    if (!choca) livres.push(hhmm_(t));
  }
  return livres;
}

/* ---------- Web App ---------- */

function agora_() {
  return new Date();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function agenda_() {
  return CalendarApp.getCalendarById(CONFIG.calendarId) || CalendarApp.getDefaultCalendar();
}

function ocupadosDoDia_(dataISO) {
  var ini = dataDe_(dataISO, 0), fim = dataDe_(dataISO, 24 * 60);
  return agenda_().getEvents(ini, fim).filter(function (e) {
    return !e.isAllDayEvent(); // anotações de dia inteiro não ocupam horário
  }).map(function (e) {
    return { inicio: e.getStartTime(), fim: e.getEndTime() };
  });
}

/** GET ?            → configuração pública
 *  GET ?data=&servico= → horários livres do dia */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!p.data) {
    return json_({ ok: true, config: {
      servicos: CONFIG.servicos, diasAbertos: CONFIG.diasAbertos,
      abre: CONFIG.abre, fecha: CONFIG.fecha, diasAFrente: CONFIG.diasAFrente
    } });
  }
  var servico = servicoPorId(p.servico);
  if (!servico) return json_({ ok: false, erro: 'dados_invalidos' });
  var agora = agora_();
  if (!dataValida(p.data, agora)) return json_({ ok: true, horarios: [] });
  return json_({ ok: true, horarios: horariosLivres(p.data, servico.minutos, ocupadosDoDia_(p.data), agora) });
}

/** POST {servico, data, hora, nome, telefone} → cria o evento na agenda. */
function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, erro: 'dados_invalidos' }); }
  var servico = servicoPorId(b && b.servico);
  var nome = String((b && b.nome) || '').trim();
  var digitos = String((b && b.telefone) || '').replace(/\D/g, '');
  if (!servico || nome.length < 2 || nome.length > 60 || digitos.length < 10 || digitos.length > 13) {
    return json_({ ok: false, erro: 'dados_invalidos' });
  }
  var agora = agora_();
  if (!dataValida(b.data, agora)) return json_({ ok: false, erro: 'data_invalida' });

  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    var livres = horariosLivres(b.data, servico.minutos, ocupadosDoDia_(b.data), agora);
    if (livres.indexOf(b.hora) === -1) return json_({ ok: false, erro: 'horario_ocupado' });
    var t = minutosDe_(b.hora);
    agenda_().createEvent(servico.nome + ' – ' + nome, dataDe_(b.data, t), dataDe_(b.data, t + servico.minutos), {
      description: 'Cliente: ' + nome + '\nWhatsApp: ' + String(b.telefone).trim() +
        '\nServiço: ' + servico.nome + ' (R$ ' + servico.preco + ')\nAgendado pela página Mimo Nails.'
    });
    return json_({ ok: true });
  } finally {
    trava.releaseLock();
  }
}
