# Agendamento Mimo Nails — design

## Intenção
A cliente da Mimo Nails agenda um horário de manicure por uma página web, e o
agendamento aparece sozinho no Google Agenda da dona, que é notificada pelo
celular como em qualquer compromisso. Sem copiar dados à mão.

## Objetivos
- Página com a identidade da Mimo Nails (logo; preto + ouro rosé), boa no celular.
- Cliente escolhe serviço → dia → horário livre → informa nome e WhatsApp → confirma.
- Só horários realmente livres na agenda aparecem (consulta ao Google Agenda).
- Ao confirmar, cria evento no Google Agenda: título "Serviço – Nome",
  telefone e serviço na descrição, duração do serviço.
- Confirmação visível para a cliente.

## Fora do escopo (por enquanto)
Pagamento, cancelamento pela cliente, lembrete automático para a cliente.

## Anti-objetivos
- Dois agendamentos no mesmo horário (o servidor rechecа o horário antes de criar).
- Página que só funciona no computador.

## Abordagens consideradas
1. **HTML no GitHub Pages + Google Apps Script como ponte (escolhida).**
   Endereço bonito, página com a cara do salão, grátis. A dona cola o script
   na conta dela e autoriza uma vez.
2. HTML servido pelo próprio Apps Script — endereço feio e aviso do Google no topo.
3. Páginas de agendamento nativas do Google Agenda — sem código, mas com a
   aparência do Google, não do salão.

## Decisões
- Agenda: Google Agenda (escolha da dona).
- Página: `manicure/index.html` neste repositório, publicada via GitHub Pages
  em `joseph1268.github.io/multitarefas/manicure/`.
- Backend: `manicure/apps-script/Code.gs` — `doGet` devolve horários livres de
  um dia; `doPost` revalida e cria o evento. A configuração (serviços,
  expediente, intervalo, antecedência) fica no script, que é a fonte da verdade,
  e a página a lê pelo `doGet`.
- Instruções de instalação em `manicure/README.md`, em português.

## Valores de exemplo (a dona troca depois)
- Serviços: Mão 40 min R$ 30; Pé 40 min R$ 35; Pé e mão 80 min R$ 60;
  Esmaltação em gel 60 min R$ 70.
- Expediente: terça a sábado, 9h–18h, grade de 20 min. Agendamento até 30 dias.

## Deixado para quem constrói
Detalhes visuais, textos, validação de telefone, modo demonstração quando a URL
do script ainda não foi configurada.
