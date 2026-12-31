# Plano de execução — 5 primeiros pontos (Etapa 5 do tasks.md)

> **Data:** 29/12/2026
> **Origem:** `PLANEJAMENTO-FEATURES-PENDENTES.md` (Fase A) → itens 5.1, 5.2, 5.3, 5.9 e 5.10 do `tasks.md`.
> **Regra:** só entra o que depende do próprio sistema; sem serviço externo.

## Visão geral

| Ordem | Item tasks.md | Feature (planejamento) | Prioridade | Depende de |
|---|---|---|---|---|
| 1 | 5.1 | Dias da turma estruturados e bloqueio de check-in em dia errado | P1 | — |
| 2 | 5.2 | Grade semanal visual | P1 | 5.1 |
| 3 | 5.3 | Check-in por QR Code e modo quiosque | P1 | 5.1 (validação de dia) e cartão QR (Etapa 4) |
| 4 | 5.9 | Regras de graduação por faixa e idade | P1 | — |
| 5 | 5.10 | Critérios além da frequência | P1 | 5.9 |

**Banco (uma migration):** `20261229000000_class_weekdays_room_and_graduation_rules`
- `class_groups`: `week_days INTEGER[]` (0=Dom … 6=Sáb) + `room TEXT` (espaço/tatame); backfill de `week_days` a partir do texto antigo `days_of_week`.
- `graduation_rules`: regra por unidade + faixa + faixa etária (`CHILD`/`ADULT`) com meta de aulas, tempo mínimo na faixa, nota mínima técnica e de comportamento, exigência de competição.
- `athletes`: `technical_evaluation`, `behavior_evaluation`, `competition_results`.

---

## 1. Item 5.1 — Dias da turma estruturados e bloqueio de check-in em dia errado

**O que será feito**
- Backend: utilitário `utils/weekdays.ts` com leitura do texto antigo (`Seg, Qua, Sex` → `[1,3,5]`), formatação de volta para rótulo e cálculo do dia da semana de uma data.
- `class_groups`: novo campo `weekDays` (lista de dias) + `room` (espaço). API de turmas aceita `weekDays` (lista) e continua aceitando `daysOfWeek` em texto (compatibilidade); resposta devolve os dois (`weekDays` e o rótulo `daysOfWeek`).
- Check-in (`POST /api/attendance/check-in`): se a data não cair em um dia da turma, responde 400 com código `CLASS_DAY_MISMATCH` e mensagem clara; com `force: true` (gestores) registra mesmo assim e grava `force` na auditoria.
- Frontend: formulário de turma com seleção de dias (Seg a Dom) e campo "Espaço/Tatame"; card da turma mostra os dias formatados; tela de Check-in mostra aviso quando a data escolhida não é dia da turma e oferece "Registrar mesmo assim" (confirmação) para gestores.

**Critérios de aceite:** turma cadastrada com dias corretos; check-in em dia errado é bloqueado para usuários comuns; turmas antigas continuam funcionando (backfill + leitura do texto legado).

## 2. Item 5.2 — Grade semanal visual

**O que será feito**
- Nova tela `/schedule` ("Grade semanal") no menu principal.
- Calendário de segunda a domingo com as turmas posicionadas por horário (eixo de horas), mostrando nome, horário, professor, espaço e quantidade de alunos; clique abre os alunos da turma (modal já existente).
- Destaque de conflitos: mesma turma em dois horários sobrepostos com o mesmo professor ou o mesmo espaço.
- Filtros: por professor, por unidade (quando o usuário tem mais de uma unidade) e opção de mostrar turmas inativas.
- Layout responsivo: grade por horário em telas grandes e lista por dia em telas pequenas.

**Critérios de aceite:** a grade reflete as turmas cadastradas; conflitos aparecem destacados; filtros funcionam.

## 3. Item 5.3 — Check-in por QR Code e modo quiosque

**O que será feito**
- Backend: `POST /api/attendance/qr-check-in` recebendo o código do cartão (`athlete:<id>`), turma opcional e data opcional.
  - Validações: código válido; aluno ativo da unidade; turma do dia (quando não informada, escolhe a turma do aluno que acontece hoje, mais próxima do horário atual); aluno vinculado à turma; dia correto; presença não duplicada no mesmo dia/turma (409).
  - Devolve aluno, turma, presença criada e avisos de saúde; registra auditoria.
- Frontend: nova tela `/kiosk` ("Quiosque") para tablet:
  - Leitura contínua de QR pela câmera (biblioteca `html5-qrcode`) + campo manual (leitor USB ou digitação do código).
  - Seleção de turma (automático pela turma do dia do aluno ou turma fixa).
  - Feedback visual grande (verde/vermelho) e sonoro (bipe via Web Audio), com reset automático.
  - Botão de tela cheia e botão "Desfazer último check-in".
  - Relógio e data visíveis; atalho para o quiosque na tela de Check-in e no menu.
- `ApiError` passa a carregar o `code` do erro para a tela reagir (ex.: já registrado, dia errado).

**Critérios de aceite:** ler o QR registra a presença correta; aluno de outra turma ou dia é recusado com aviso; não duplica presença; desfazer último check-in funciona.

## 4. Item 5.9 — Regras de graduação por faixa e idade

**O que será feito**
- Backend: modelo `GraduationRule` por unidade + faixa + faixa etária (`CHILD` < 16 anos, `ADULT` ≥ 16 anos ou sem data de nascimento).
  - Faixas infantis: branca, cinza, amarela, laranja e verde. Faixas adultas: branca, azul, roxa, marrom e preta.
  - Campos: meta de aulas por grau, tempo mínimo na faixa (meses), nota mínima técnica, nota mínima de comportamento, exigência de resultado em competição.
  - Regra não configurada usa a meta padrão da unidade (`classesPerStripe`) — comportamento atual preservado.
- Rotas: `GET /api/graduations/rules` (regras efetivas) e `PUT /api/graduations/rules` (salvar, com auditoria). `/eligible` e `/athletes/:id/history` passam a usar a regra da faixa/idade do aluno.
- Frontend: botão "Regras" na tela de Graduações com modal de configuração das 10 combinações (5 infantis + 5 adultas); cada candidato mostra a meta da sua regra.

**Critérios de aceite:** elegibilidade usa a regra da faixa/idade do aluno; unidade consegue configurar as metas.

## 5. Item 5.10 — Critérios além da frequência

**O que será feito**
- Backend: campos no aluno `technicalEvaluation` (0–10), `behaviorEvaluation` (0–10) e `competitionResults` (texto), aceitos no cadastro/edição e devolvidos na ficha.
- Elegibilidade: cada candidato recebe a lista de critérios com situação (atendido/pendente) e motivo:
  - Aulas desde a última graduação ≥ meta da regra;
  - Tempo mínimo na faixa (meses desde a última promoção ou matrícula) ≥ regra;
  - Avaliação técnica ≥ nota mínima (quando a regra exigir);
  - Comportamento ≥ nota mínima (quando a regra exigir);
  - Resultado em competição registrado (quando a regra exigir).
  - Só é elegível quando todos os critérios ativos são atendidos.
- Frontend: tela de Graduações mostra os critérios de cada candidato (atendido/pendente + motivo do que falta); ficha e cadastro do aluno ganham os campos de avaliação técnica, comportamento e competição.

**Critérios de aceite:** aluno só aparece como elegível quando cumpre todos os critérios ativos; a tela explica o que falta.

---

## Verificação prevista
- `tsc --noEmit` no backend e no frontend; `npm test` no backend (novos testes de dias da semana, regras/critérios de graduação e leitura do código QR); `npm run build` no frontend.
- Aplicar a migration no banco local e conferir o backfill de `week_days`.
- Roteiro de API contra o servidor local: criar/editar turma com dias, check-in bloqueado e forçado, QR check-in (sucesso, duplicado, dia errado, aluno de outra turma), regras de graduação e critérios.

## Próximos itens ao concluir (sinalização)
Seguindo a Fase A do planejamento, depois destes 5:
6. **5.4** Capacidade da turma e lista de espera (P2)
7. **5.5** Aulas experimentais (P2)
8. **5.6** Presença por aluno: calendário e sequência de treinos (P2)
9. **5.7** Relatório de ocupação (P2)
10. **5.11** Histórico de graduação com responsável vinculado (P2)
11. **5.12** Mural de graduação (P2)
12. **5.13** Certificado de graduação em PDF (P2)
13. **5.14** Simulador de progressão (P2)
14. **5.8** Ponto do instrutor (P3)
15. **7.1** Painel analítico com gráficos (P1) · **7.2** Relatórios em PDF (P1) · **7.3** Retenção e evasão (P1)
