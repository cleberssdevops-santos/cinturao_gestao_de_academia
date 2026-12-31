# Planejamento — Features pendentes (IDEIAS-FEATURES.md §2)

> **Data da análise:** 29/12/2026
> **Fonte:** `IDEIAS-FEATURES.md` — seção "2. Novas features — por área" (56 features).
> **Método:** conferência no código atual (backend Fastify + Prisma, frontend React) e no `tasks.md` (Etapa 4 concluída em 28/12/2026).
> **Legenda:** ✅ implementado · 🟡 parcial (falta algo) · ⬜ não implementado.

## Resumo

| Situação | Qtd. | Itens |
|---|---:|---|
| ✅ Implementado | 24 | 2.1 completa (9) + 2.7 (5) + 2.2 (F-01, F-02, F-03, F-04, F-05, F-06, F-07) + 2.3 (F-10, F-11, F-15) — entregues em 29/12/2026 |
| 🟡 Parcial | 8 | E-mail transacional, dashboard analítico, exportação PDF/CSV, testes+CI, recuperação+2FA, Docker+deploy, observabilidade, acessibilidade/i18n |
| ⬜ Não implementado | 24 | 23 itens na lista abaixo + 1 dependente de serviço externo (cobrança recorrente) |

**Fora do escopo desta lista (dependem de serviço externo):** cobrança recorrente (Pix/boleto/cartão), nota fiscal integrada, envio automático por WhatsApp, monitoramento em nuvem (Sentry), armazenamento em nuvem de fotos/documentos e app nativo. As versões viáveis sem serviço externo (ex.: mensagem pronta de WhatsApp, recibo/PDF, PWA) estão listadas abaixo.

---

## 1. O que já temos (não entra na lista de pendências)

| Área | Itens entregues |
|---|---|
| 2.1 Gestão de atletas | Ficha completa, upload de foto (servidor local com redimensionamento), importação/exportação CSV, validação de CPF/telefone, soft delete + lixeira, documentos e atestado com validade/alerta, saúde e lesões com alerta no check-in, duplicidade e mesclagem, cartão com QR Code |
| 2.7 Plataforma | Migrations versionadas, rate limiting e lockout, auditoria (`AuditLog`), sessões revogáveis (`RefreshToken`), soft delete em atletas/turmas/usuários |

> Observação: o cartão do aluno já gera o QR Code (`athlete:<id>`), mas **a leitura desse QR no check-in ainda não existe** (item 2.2 abaixo).

---

## 2. Lista de planejamento — o que ainda falta

### 2.2 Frequência e turmas

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-01 | Check-in por QR Code ou tablet (quiosque) | P1 | ✅ | Entregue em 29/12/2026 (item 5.3): tela `/kiosk`, leitura por câmera e manual, validações, feedback visual/sonoro, tela cheia e desfazer último check-in. |
| F-02 | Grade semanal visual | P1 | ✅ | Entregue em 29/12/2026 (item 5.2): tela `/schedule` com grade por dia/horário, conflitos destacados e filtros por professor/unidade. |
| F-03 | Validação de dia da turma | P1 | ✅ | Entregue em 29/12/2026 (item 5.1): dias estruturados (`weekDays`), backfill dos dados antigos, bloqueio de check-in em dia errado e exceção para gestores. |
| F-04 | Capacidade e lista de espera | P2 | ✅ | Entregue em 29/12/2026 (item 5.4): vagas por turma, ocupação no card, bloqueio `CLASS_FULL`, lista de espera com posição e aviso ao abrir vaga. |
| F-05 | Aulas experimentais | P2 | ✅ | Entregue em 29/12/2026 (item 5.5): tela `/trials`, situações e conversão em aluno com um clique. |
| F-06 | Presença por aluno (visão do atleta) | P2 | ✅ | Entregue em 29/12/2026 (item 5.6): calendário mensal de treinos, recorde de sequência e resumo por turma na ficha. |
| F-07 | Relatório de ocupação | P2 | ✅ | Entregue em 29/12/2026 (item 5.7): tela `/reports` com ocupação por turma, horários mais cheios/ociosos e exportação CSV. |
| F-08 | Check-in offline (PWA) | P2 | ⬜ | Manifest, service worker, cache do app shell, fila local (IndexedDB), sincronização sem duplicar e ajuste da tela para tablet. (Também atende L14.) |
| F-09 | Ponto do instrutor | P3 | ⬜ | Registro de aulas dadas por instrutor e relatório mensal de horas/aulas com exportação. |

### 2.3 Graduação

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-10 | Regras por faixa e idade | P1 | ✅ | Entregue em 29/12/2026 (item 5.9): `GraduationRule` por faixa e faixa etária, 10 combinações configuráveis e tela de regras. |
| F-11 | Critérios além da frequência | P1 | ✅ | Entregue em 29/12/2026 (item 5.10): tempo mínimo na faixa, avaliação técnica, comportamento e competição, com critérios e motivos na elegibilidade. |
| F-12 | Mural de graduação | P2 | ⬜ | Tela de cerimônia com próximos elegíveis e histórico do mês, com modo tela cheia. |
| F-13 | Certificado em PDF | P2 | ⬜ | Certificado de graduação com nome, faixa/grau, data, responsável e marca da unidade; baixar e imprimir. |
| F-14 | Simulador de progressão | P2 | ⬜ | "Se treinar X vezes/semana, chega ao próximo grau em..." na ficha e na tela de graduação, usando meta da faixa/idade e frequência recente. |
| F-15 | Histórico auditável | P2 | ✅ | Entregue em 29/12/2026 (item 5.11): `promotedById` vinculado ao usuário, backfill dos registros antigos e responsável exibido na ficha e em Graduações. |

### 2.4 Financeiro e matrículas (módulo novo)

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-16 | Planos e mensalidades | P1 | ⬜ | Módulo novo: cadastro de planos (mensal/trimestral/anual), matrícula do aluno com vencimento, histórico de mensalidades, baixa de pagamento (paga/aberta/atrasada) e tela com filtros. Não há nenhum model financeiro no Prisma hoje. |
| F-17 | Inadimplência | P2 | ⬜ | Painel de atrasos (dias e valor), régua de cobrança com mensagens prontas e bloqueio opcional de check-in (desligado por padrão). |
| F-18 | Contratos e termos | P2 | ⬜ | Modelo de contrato de matrícula, controle de vigência com aviso de vencimento e geração em PDF com a marca da unidade. |
| F-19 | Despesas e fluxo de caixa | P3 | ⬜ | Lançamento de despesas por categoria/unidade e resumo mensal de entradas, saídas e saldo. |
| F-20 | Nota fiscal / recibo | P3 | ⬜ | Recibo em PDF para mensalidade paga com marca da unidade e histórico por aluno. *(Integração fiscal com prefeitura fica para depois — serviço externo.)* |

### 2.5 Comunicação e engajamento

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-21 | WhatsApp integrado | P1 | ⬜ | Versão sem provedor externo: botões que abrem o WhatsApp com mensagem pronta (lembrete de aula, graduação, aniversário, cobrança), modelos editáveis pela unidade com nome do aluno e registro de quando foi aberta/enviada. *(Envio automático via API oficial fica para depois.)* |
| F-22 | Notificações internas | P1 | ⬜ | Central de avisos para a equipe (aluno sem atestado, turma sem instrutor, aluno sumido, mensalidade atrasada), marcar como lido e filtrar por tipo. |
| F-23 | E-mail transacional | P1 | 🟡 | O `mailer.ts` só envia recuperação de senha. Faltam modelos de boas-vindas ao aluno, aviso de graduação e lembrete de mensalidade, além do histórico de e-mails enviados por aluno. |
| F-24 | Portal do aluno (PWA) | P2 | ⬜ | Acesso próprio do aluno (login simples) para ver frequência, graduação, próximas aulas e avisos, somente leitura e sem acesso ao painel administrativo. |
| F-25 | Mural/feed da academia | P2 | ⬜ | Publicações (fotos, campeonatos, avisos, conquistas), exibição no painel e, opcionalmente, no portal do aluno; edição/remoção por gestores. |
| F-26 | Gamificação | P2 | ⬜ | Selos e sequência de treinos para alunos e ranking opcional por frequência (ligável/desligável pela unidade). A sequência (streak) já existe na ficha, mas sem selos/ranking. |
| F-27 | Convites e indicação | P3 | ⬜ | Link de indicação por aluno, registro de quem indicou e acompanhamento das indicações que viraram matrícula. |

### 2.6 Relatórios e inteligência de negócio

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-28 | Dashboard analítico | P1 | 🟡 | O dashboard tem KPIs e distribuição por faixa (barras). Faltam gráficos históricos: evolução de matrículas, frequência por semana, retenção, com filtro de período/unidade. |
| F-29 | Exportação PDF/CSV | P1 | 🟡 | CSV de atletas (com filtros) e presenças já existe. Falta exportação em **PDF** (alunos, presença, graduação, financeiro) com a marca da unidade. |
| F-30 | Retenção e evasão | P1 | ⬜ | Taxa de retenção por período/coorte, tempo médio de vida do aluno, motivo de saída no arquivamento (campo `exitReason` já existe, falta o relatório) e lista de alunos com risco de evasão (sem treinar há X dias). |
| F-31 | Comparativo entre unidades | P2 | ⬜ | Visão consolidada para `SUPER_ADMIN`: alunos, frequência, graduações e financeiro por unidade. |
| F-32 | Metas e alertas | P2 | ⬜ | Metas de captação/retenção por unidade e alertas quando um indicador piora em relação ao período anterior. |
| F-33 | Snapshot semanal por e-mail | P2 | ⬜ | Resumo semanal para gestores (novos alunos, frequência, graduações, atrasos, avisos), automático e sob demanda. |

### 2.7 Plataforma, segurança e operação

| # | Feature | Prioridade | Situação | O que falta / observação |
|---|---|---|---|---|
| F-34 | Testes + CI | P0 | 🟡 | CI já roda migrations + build + 50 testes unitários. Faltam testes de integração (rotas + Prisma), E2E com Playwright (login, check-in, cadastro, promoção) e cobertura mínima no CI. |
| F-35 | Recuperação de senha + 2FA | P1 | 🟡 | Recuperação e troca de senha já existem. Falta **2FA (TOTP)** opcional para admins/gestores e códigos de recuperação. |
| F-36 | Docker + deploy | P1 | 🟡 | Dockerfiles, `docker-compose.yml` e scripts de backup/restore já existem. Falta o teste de fumaça (`docker compose up --build`) e validar backup/restore em ambiente de teste. |
| F-37 | Observabilidade | P1 | 🟡 | Health check com banco e logs estruturados já existem. Faltam tracing/alertas (Sentry/OpenTelemetry) e alertas operacionais. *(Sentry depende de conta externa.)* |
| F-38 | LGPD | P1 | ⬜ | Consentimento do responsável para menores, política de privacidade, exportação e exclusão de dados pessoais. Não há nada implementado. |
| F-39 | Acessibilidade e i18n | P2 | 🟡 | Há cuidados pontuais (sidebar com foco/aria/inert). Falta auditoria de teclado/contraste/textos alternativos nos fluxos principais e centralizar os textos da interface para tradução. |
| F-40 | Tema escuro | P2 | ⬜ | Alternância claro/escuro aproveitando as CSS variables existentes, com preferência salva. |
| F-41 | App mobile nativo | P3 | ⬜ | Projeto separado (React Native/Expo). A alternativa viável no curto prazo é o PWA instalável (F-08). |

> Itens já concluídos em 2.7 (não repetidos): migrations versionadas, rate limiting e lockout, auditoria, sessões revogáveis e soft delete global.

---

## 3. Ordem sugerida de execução

### Fase A — Fechar o tatame (P1, sem dependência externa)
1. ~~**F-03** Validação de dia da turma~~ ✅ 29/12/2026
2. ~~**F-02** Grade semanal visual~~ ✅ 29/12/2026
3. ~~**F-01** Check-in por QR Code e modo quiosque~~ ✅ 29/12/2026
4. ~~**F-10** Regras de graduação por faixa e idade~~ ✅ 29/12/2026
5. ~~**F-11** Critérios além da frequência~~ ✅ 29/12/2026
6. **F-28** Dashboard analítico (gráficos históricos).
7. **F-29** Relatórios em PDF.
8. **F-30** Retenção e evasão.
9. **F-38** LGPD.
10. **F-34 / F-35 / F-36 / F-37** Fechar os parciais de plataforma (integração/E2E, 2FA, teste Docker, observabilidade).

### Fase B — Comunicação e financeiro (P1/P2)
11. **F-16** Planos e mensalidades (base do financeiro).
12. **F-17** Inadimplência.
13. **F-22** Notificações internas.
14. **F-23** E-mail transacional (completar).
15. **F-21** WhatsApp com mensagem pronta.
16. **F-18** Contratos e termos.

### Fase C — Engajamento e expansão (P2/P3)
17. ~~**F-06** Calendário de treinos na ficha~~ ✅ 29/12/2026
18. ~~**F-15** Histórico de graduação vinculado ao usuário~~ ✅ 29/12/2026
19. **F-12 / F-13 / F-14** Mural, certificado e simulador de progressão.
20. ~~**F-04 / F-05 / F-07** Capacidade/lista de espera, aulas experimentais e relatório de ocupação~~ ✅ 29/12/2026
21. **F-08** PWA e check-in offline.
22. **F-24 / F-25 / F-26** Portal do aluno, mural/feed e gamificação.
23. **F-31 / F-32 / F-33** Comparativo entre unidades, metas/alertas e snapshot semanal.
24. **F-39 / F-40** Acessibilidade/i18n e tema escuro.
25. **F-09 / F-19 / F-20 / F-27 / F-41** Ponto do instrutor, despesas/fluxo de caixa, recibos, indicação e app nativo.

---

## 4. Contagem por prioridade (pendências)

| Prioridade | Itens (inclui parciais) |
|---|---|
| **P0** | F-34 |
| **P1** | F-01, F-02, F-03, F-10, F-11, F-16, F-21, F-22, F-23, F-28, F-29, F-30, F-35, F-36, F-37, F-38 |
| **P2** | F-08, F-12, F-13, F-14, F-17, F-18, F-24, F-25, F-26, F-31, F-32, F-33, F-39, F-40 |
| **P3** | F-09, F-19, F-20, F-27, F-41 |
