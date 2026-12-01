# Agendamento Mimo Nails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página de agendamento da Mimo Nails que cria eventos no Google Agenda da dona via Google Apps Script.

**Architecture:** `manicure/index.html` (estático, GitHub Pages) chama um Web App do Apps Script (`manicure/apps-script/Code.gs`). `doGet` devolve config e horários livres; `doPost` revalida e cria o evento. A lógica de horários é composta de funções puras no `Code.gs`, testadas em Node carregando o arquivo num `vm` com stubs de `CalendarApp`/`ContentService`.

**Tech Stack:** HTML/CSS/JS sem build; Google Apps Script (V8); testes com `node:test` (Node ≥ 18); smoke da página com Playwright pré-instalado.

**Spec:** `docs/superpowers/specs/2026-12-01-manicure-agendamento-design.md`

## Global Constraints
- Fuso: `America/Sao_Paulo` (em `appsscript.json` e `TZ` nos testes).
- Serviços: Mão 40 min R$ 30; Pé 40 min R$ 35; Pé e mão 80 min R$ 60; Esmaltação em gel 60 min R$ 70.
- Expediente: terça a sábado (dias 2–6), 09:00–18:00; grade 20 min; até 30 dias à frente.
- Título do evento: `"<Serviço> – <Nome>"`; descrição com WhatsApp e serviço.
- Todo texto para a cliente em português; visual preto + ouro rosé com `logo.jpg`.
- Sem dependências npm; tudo em arquivos únicos.

## Review Focus
- Horário que termina depois das 18:00 não pode ser oferecido (serviço de 80 min às 17:00) → teste na Task 1.
- Horários já passados no dia de hoje não aparecem → teste na Task 1.
- Dois agendamentos simultâneos no mesmo horário: o segundo `doPost` recebe `{ok:false, erro:"horario_ocupado"}` → teste na Task 2.
- Corpo inválido (sem nome, telefone curto, serviço desconhecido, dia fechado) → `{ok:false}` sem criar evento → teste na Task 2.
- Página sem URL do script configurada não quebra: entra em modo demonstração com aviso → smoke na Task 3.

---

### Task 1: Lógica de horários livres

**Files:**
- Create: `manicure/apps-script/Code.gs`, `manicure/apps-script/appsscript.json`
- Test: `manicure/tests/slots.test.mjs`, `manicure/tests/load-gs.mjs` (carrega `Code.gs` em `vm` e devolve o contexto)

**Interfaces:**
- Produces: `CONFIG = {servicos:[{id,nome,minutos,preco}], diasAbertos:[2..6], abre:"09:00", fecha:"18:00", passoMin:20, diasAFrente:30, calendarId:"primary"}`;
  `servicoPorId(id) -> servico|null`;
  `horariosLivres(dataISO:string, minutos:number, ocupados:{inicio:Date,fim:Date}[], agora:Date) -> string[]` ("HH:MM", ordenado);
  `dataValida(dataISO, agora) -> boolean` (dia aberto, não passado, ≤ diasAFrente).

- [ ] **Step 1:** Testes (com `TZ=America/Sao_Paulo`): segunda → `dataValida` false; terça sem ocupados, 40 min → primeiro "09:00", último "17:20"; 80 min → último "16:40"; ocupado 10:00–11:00 com 40 min exclui "09:40","10:00","10:20","10:40" e mantém "09:00","11:00"; com `agora` = mesmo dia 13:05 → primeiro "13:20"; data a 31 dias → false.
- [ ] **Step 2:** `TZ=America/Sao_Paulo node --test manicure/tests/` → FAIL.
- [ ] **Step 3:** Implementar em `Code.gs` (funções globais, sem `import`); `appsscript.json` com `timeZone`, `runtimeVersion:"V8"`, `webapp:{executeAs:"USER_DEPLOYING", access:"ANYONE_ANONYMOUS"}`, escopo de calendário.
- [ ] **Step 4:** Rodar testes → PASS.
- [ ] **Step 5:** Commit `feat(manicure): lógica de horários livres`.

### Task 2: Endpoints doGet / doPost

**Files:**
- Modify: `manicure/apps-script/Code.gs`
- Test: `manicure/tests/endpoints.test.mjs` (stub `CalendarApp.getCalendarById(id)` com `getEvents(ini,fim)` e `createEvent(titulo,ini,fim,{description})` em memória; stub `ContentService` que devolve o texto)

**Interfaces:**
- Consumes: Task 1.
- Produces: `doGet(e)`: sem `e.parameter.data` → `{ok:true, config:{servicos,diasAbertos,abre,fecha,diasAFrente}}`; com `data` e `servico` → `{ok:true, horarios:string[]}`.
  `doPost(e)`: corpo JSON em `e.postData.contents` = `{servico, data, hora, nome, telefone}` → `{ok:true}` ou `{ok:false, erro:"dados_invalidos"|"data_invalida"|"horario_ocupado"}`. Usa `LockService.getScriptLock()` (stub no teste) em volta da recheca + criação. Telefone válido = 10–13 dígitos após remover não-dígitos; nome 2–60 chars.

- [ ] **Step 1:** Testes: config listada; horários do dia; POST válido cria 1 evento com título "Pé e mão – Maria" e duração 80 min; mesmo POST repetido → `horario_ocupado` e ainda 1 evento; nome vazio / telefone "123" / servico "x" → `dados_invalidos`, 0 eventos; segunda-feira → `data_invalida`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar; respostas via `ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)`.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(manicure): endpoints do Apps Script`.

### Task 3: Página de agendamento

**Files:**
- Create: `manicure/index.html` (usa `manicure/logo.jpg`)
- Test: `manicure/tests/page.smoke.mjs` (Playwright: abre via `file://`, viewport 390×844)

**Interfaces:**
- Consumes: contrato HTTP da Task 2. Constante `SCRIPT_URL` no topo do `<script>`; vazia → modo demonstração (config local igual ao `CONFIG`, horários fictícios, sem POST real, faixa "Modo demonstração").
- POST com `Content-Type: text/plain` (evita preflight CORS do Apps Script).

- [ ] **Step 1:** Smoke: carrega sem erro de console; mostra "Modo demonstração"; escolhe "Pé e mão", primeira data habilitada, primeiro horário, preenche nome/telefone, confirma → texto "Agendamento confirmado" visível; sem rolagem horizontal; screenshot conferido.
- [ ] **Step 2:** Rodar → FAIL (arquivo não existe).
- [ ] **Step 3:** Implementar: cabeçalho com logo; passos serviço → data (próximos 30 dias, fechados desabilitados) → horários → dados → confirmar; estados de carregando/erro ("Esse horário acabou de ser ocupado, escolha outro").
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(manicure): página de agendamento`.

### Task 4: Guia de instalação

**Files:**
- Create: `manicure/README.md`

- [ ] **Step 1:** Escrever em português: criar projeto no script.google.com, colar `Code.gs` e `appsscript.json`, Implantar → App da Web (executar como eu, acesso qualquer pessoa), autorizar, copiar URL para `SCRIPT_URL`; ativar GitHub Pages (branch, pasta raiz) e endereço final; como trocar serviços/horários (editar `CONFIG` e reimplantar como nova versão); como rodar os testes.
- [ ] **Step 2:** Conferir que todos os nomes citados batem com os arquivos.
- [ ] **Step 3:** Commit `docs(manicure): guia de instalação`.
