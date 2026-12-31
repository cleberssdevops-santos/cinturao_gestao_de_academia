# Plano de execução — próximos 5 pontos (Etapa 5 do tasks.md)

> **Data:** 29/12/2026
> **Origem:** `tasks.md` §11.2 (próximos itens após 5.1, 5.2, 5.3, 5.9 e 5.10).
> **Regra:** só entra o que depende do próprio sistema; sem serviço externo.

## Visão geral

| Ordem | Item tasks.md | Feature (planejamento) | Prioridade | Depende de |
|---|---|---|---|---|
| 1 | 5.4 | Capacidade da turma e lista de espera | P2 | 5.1 (turmas) |
| 2 | 5.5 | Aulas experimentais | P2 | 2.1 (cadastro de aluno) |
| 3 | 5.6 | Presença por aluno: calendário e sequência de treinos | P2 | presenças (Etapa 1/5) |
| 4 | 5.7 | Relatório de ocupação | P2 | 5.1 e 5.4 (capacidade) |
| 5 | 5.11 | Histórico de graduação com responsável vinculado | P2 | 5.9/5.10 (graduação) |

**Banco (uma migration):** `20261229010000_capacity_waitlist_trials_and_promoter`
- `class_groups`: `capacity INTEGER` (vagas opcionais).
- `class_waitlist`: fila de espera por turma (`athlete_id`, `class_group_id`, `notified_at`, `created_at`), única por aluno+turma.
- `trial_classes`: interessados em aula experimental (nome, telefone, e-mail, origem do contato, turma, data, situação, aluno convertido).
- `belt_history`: `promoted_by_id` (usuário do sistema que promoveu) + backfill pelo nome quando houver correspondência na unidade.

---

## 1. Item 5.4 — Capacidade da turma e lista de espera

**O que será feito**
- Backend:
  - `class_groups.capacity` (opcional) aceito na criação/edição; resposta da turma devolve `capacity`, `waitlistCount` e `waitlistNotifiedCount`.
  - `POST /api/classes/:id/athletes`: se a turma tem capacidade e o novo vínculo ultrapassa as vagas, responde `409 CLASS_FULL` com a mensagem; com `waitlist: true` no corpo, coloca os alunos na lista de espera em vez de vincular.
  - Lista de espera: `GET /api/classes/:id/waitlist` (com posição), `POST /api/classes/:id/waitlist` (adiciona aluno), `DELETE /api/classes/:id/waitlist/:athleteId` (remove).
  - Aviso de vaga: ao desvincular um aluno (ou aumentar a capacidade) com fila e vaga livre, o próximo da fila é marcado como avisado (`notifiedAt`) e a resposta devolve `waitlistNotified` para a tela mostrar o aviso.
- Frontend:
  - `Classes.tsx`: campo "Vagas (opcional)" no modal; card com indicador de ocupação (barra e "X/Y vagas", selo "Turma cheia") e contagem da lista de espera.
  - `ClassStudentsModal`: mostra ocupação, seção "Lista de espera" com posição e ações (remover, avisar), e ao tentar vincular com a turma cheia oferece "Entrar na lista de espera".

**Critérios de aceite:** turma cheia não aceita novo aluno sem entrar na espera; vaga liberada avisa o próximo da fila.

## 2. Item 5.5 — Aulas experimentais

**O que será feito**
- Backend: novo módulo `trials` (`/api/trials`):
  - `GET /api/trials` com filtros de situação e período; `POST`, `PATCH`, `DELETE`.
  - Situações: `SCHEDULED` (agendado), `ATTENDED` (compareceu), `ENROLLED` (matriculado), `DECLINED` (desistiu).
  - `POST /api/trials/:id/convert`: cria o aluno com os dados já preenchidos (nome, telefone, e-mail, observações), vincula à turma escolhida (se houver vaga; senão avisa), marca o interessado como matriculado e guarda o aluno convertido.
- Frontend: nova tela `/trials` ("Aulas experimentais") no menu: lista com filtros, cadastro/edição, ações de situação e botão "Converter em aluno" (abre a ficha do aluno criado).

**Critérios de aceite:** interessado percorre o fluxo até virar aluno; origem do contato fica registrada.

## 3. Item 5.6 — Presença por aluno: calendário e sequência de treinos

**O que será feito**
- Backend: `GET /api/athletes/:id/overview` passa a devolver:
  - `attendanceDays`: dias distintos treinados (YYYY-MM-DD);
  - `stats.bestStreak`: recorde pessoal de sequência (mesma regra da sequência atual);
  - `attendanceByClass`: resumo de presenças por turma (nome e total).
- Frontend: na ficha do atleta, seção "Frequência": calendário mensal com navegação de mês e dias treinados destacados, sequência atual + recorde e resumo por turma.

**Critérios de aceite:** calendário e sequência batem com as presenças registradas.

## 4. Item 5.7 — Relatório de ocupação

**O que será feito**
- Backend: novo módulo `reports` (`/api/reports`):
  - `GET /api/reports/occupancy?from=&to=`: por turma — alunos vinculados, capacidade, número de aulas no período (dias da semana × datas), presenças no período, média de presença por aula, taxa de ocupação (média de presença ÷ capacidade, quando houver) e taxa de vínculo (alunos ÷ capacidade); lista de horários mais cheios e mais ociosos.
  - `GET /api/reports/occupancy/export?from=&to=`: CSV do relatório respeitando o período.
- Frontend: nova tela `/reports` ("Relatórios") no menu: filtro de período, tabela por turma, listas de horários mais cheios/ociosos e botão "Exportar CSV".

**Critérios de aceite:** números conferem com as turmas e presenças; exportação respeita o período escolhido.

## 5. Item 5.11 — Histórico de graduação com responsável vinculado

**O que será feito**
- Backend: `belt_history.promoted_by_id` (FK para `users`, `onDelete: SetNull`); a promoção grava o usuário logado além do nome em texto; histórico (ficha e graduações) devolve `promotedByUser: { id, name }`; backfill dos registros antigos pelo nome na mesma unidade.
- Frontend: ficha do atleta e modal de histórico em Graduações mostram "Responsável: nome" com o usuário vinculado (quando houver), data e observação.

**Critérios de aceite:** cada promoção mostra o responsável vinculado ao usuário.

---

## Verificação prevista
- `tsc --noEmit` no backend e no frontend; `npm test` no backend (novos testes de ocupação, sequência/recorde e conversão de experimental); `npm run build` no frontend.
- Aplicar a migration no banco local e conferir o backfill de `promoted_by_id`.
- Roteiro de API contra o servidor local: capacidade/lista de espera (bloqueio, espera, aviso ao abrir vaga), experimentais (criar, atualizar situação, converter em aluno), ficha (calendário/recorde/por turma), relatório de ocupação + CSV, promoção com responsável vinculado.

## Próximos itens ao concluir (sinalização)
Seguindo a Etapa 5:
6. **5.12** Mural de graduação (P2)
7. **5.13** Certificado de graduação em PDF (P2)
8. **5.14** Simulador de progressão (P2)
9. **5.8** Ponto do instrutor (P3)

Depois: Etapa 6 (financeiro, comunicação e engajamento) e Etapa 7 (relatórios, inteligência e expansão).
