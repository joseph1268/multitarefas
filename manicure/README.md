# Agendamento Mimo Nails

Página onde a cliente escolhe serviço, dia e horário. O agendamento entra
sozinho no seu **Google Agenda**, e o celular avisa como qualquer compromisso.

- `index.html`: a página que a cliente vê.
- `logo.jpg`: o logo da Mimo Nails.
- `apps-script/Code.gs` e `apps-script/appsscript.json`: o script que liga a
  página à sua agenda.
- `tests/`: testes automáticos.

Enquanto o script não estiver ligado, a página funciona em **modo
demonstração**: dá para clicar em tudo, mas nada vai para a agenda.

---

## 1. Ligar o script à sua agenda (uma vez só, cerca de 10 minutos)

1. Entre em <https://script.google.com> com a conta Google **da agenda onde os
   horários devem aparecer** e clique em **Novo projeto**.
2. Dê o nome **Agendamento Mimo Nails** (clique em "Projeto sem título", no topo).
3. Apague o conteúdo de `Código.gs` e cole todo o conteúdo de
   [`apps-script/Code.gs`](apps-script/Code.gs). Salve com o ícone de disquete.
4. Clique na engrenagem **Configurações do projeto**, marque
   **Mostrar arquivo de manifesto "appsscript.json" no editor** e volte ao
   **Editor** (ícone `< >`).
5. Abra `appsscript.json`, apague tudo, cole o conteúdo de
   [`apps-script/appsscript.json`](apps-script/appsscript.json) e salve.
6. Clique em **Implantar → Nova implantação**. Na engrenagem ao lado de
   "Selecionar tipo", escolha **App da Web** e preencha:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
7. Clique em **Implantar** e depois em **Autorizar acesso**. Escolha sua conta.
   O Google vai mostrar o aviso "O Google não verificou este app"; isso é
   normal para scripts pessoais. Clique em **Avançado → Acessar Agendamento
   Mimo Nails (não seguro) → Permitir**. O script só mexe na sua agenda.
8. Copie a **URL do app da Web**. Ela começa com
   `https://script.google.com/macros/s/` e termina com `/exec`.
9. No arquivo `index.html`, procure a linha:

   ```js
   const SCRIPT_URL = '';
   ```

   e cole a URL entre as aspas:

   ```js
   const SCRIPT_URL = 'https://script.google.com/macros/s/AKfy.../exec';
   ```

10. Salve o arquivo e envie a mudança para o GitHub. Pronto: a faixa
    "Modo demonstração" some e os agendamentos passam a ir para a sua agenda.

**Teste:** faça um agendamento pela página e veja o evento aparecer no Google
Agenda, com título "Pé e mão – Nome", e o WhatsApp da cliente na descrição.

## 2. Publicar a página (GitHub Pages, grátis)

1. No GitHub, abra o repositório **multitarefas → Settings → Pages**.
2. Em **Build and deployment → Source**, escolha **Deploy from a branch**.
3. Em **Branch**, escolha o branch onde está a pasta `manicure` (por exemplo
   `master`, depois de juntar as mudanças) e a pasta **/ (root)**. Clique em
   **Save**.
4. Em um ou dois minutos, a página fica no ar em:
   **https://joseph1268.github.io/multitarefas/manicure/**

Envie esse link para as clientes ou coloque na bio do Instagram.

## 3. Mudar serviços, preços ou horários

Tudo fica no começo de `Code.gs`, dentro de `CONFIG`:

```js
servicos: [
  { id: 'mao', nome: 'Mão', minutos: 40, preco: 30 },
  ...
],
diasAbertos: [2, 3, 4, 5, 6], // 0 = domingo … 6 = sábado
abre: '09:00',
fecha: '18:00',
passoMin: 20,       // de quantos em quantos minutos começa um horário
diasAFrente: 30,    // até quantos dias à frente a cliente pode marcar
```

Depois de editar no script.google.com, salve e vá em
**Implantar → Gerenciar implantações → lápis (editar) → Versão: Nova versão →
Implantar**. A URL continua a mesma, e a página passa a usar os novos valores
sozinha.

Para um serviço novo, use um `id` sem espaços nem acentos (por exemplo
`'spa-dos-pes'`).

**Bloquear um horário** (almoço, folga, compromisso): basta criar um evento no
seu Google Agenda nesse horário. A página não vai oferecê-lo.
Eventos de **dia inteiro** (aniversários, lembretes) não bloqueiam nada. Para
fechar um dia inteiro, crie um evento comum das 9h às 18h.

## 4. Testes (para quem mexer no código)

Os testes usam Node 18 ou mais recente.

```bash
TZ=America/Sao_Paulo node --test 'manicure/tests/*.test.mjs'
```

```bash
node manicure/tests/page.smoke.mjs
```

```bash
node manicure/tests/page.live.mjs
```

O segundo comando abre a página num navegador automático (Playwright) e faz um
agendamento completo em modo demonstração. O terceiro faz o mesmo com a
agenda simulada (carregamento lento, troca de serviço, telefone com +55).
