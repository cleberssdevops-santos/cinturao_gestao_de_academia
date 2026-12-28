# KeyBJJ — Análise e Ideias de Evolução

> Documento de estudo gerado a partir da leitura do código atual (backend Fastify + Prisma/PostgreSQL, frontend React 18 + Vite + Tailwind, multi-tenant com RBAC).
> Nada foi executado; as observações vêm da leitura estática dos arquivos.

---

## 1. Retrato atual do projeto

### O que já existe
| Área | O que está implementado | Arquivos principais |
|---|---|---|
| Autenticação | Login, refresh token em cookie HttpOnly, rotação, logout, troca de unidade, `/auth/me` | `backend/src/modules/auth/auth.routes.ts`, `backend/src/plugins/auth.ts` |
| Multi-tenant + RBAC | `Tenant`, `User`, `TenantUser` com papéis `SUPER_ADMIN`, `TENANT_ADMIN`, `MANAGER`, `USER` | `backend/prisma/schema.prisma` |
| Identidade visual | Logo (base64 até 512 KB), cores primária/sidebar, nome, slogan, descrição; branding público por slug no login | `backend/src/modules/tenants/tenants.routes.ts`, `frontend/src/pages/Branding.tsx` |
| Atletas | CRUD completo, busca, filtros por faixa/status, paginação, resumo por status/faixa, campos de responsável e atestado médico | `backend/src/modules/athletes/*`, `frontend/src/pages/Athletes.tsx` |
| Turmas | CRUD de turmas com dias, horário, instrutor e ativação | `backend/src/modules/classes/classes.routes.ts`, `frontend/src/pages/Classes.tsx` |
| Presença | Check-in/desfazer por turma e data, listagem filtrada | `backend/src/modules/attendance/attendance.routes.ts`, `frontend/src/pages/CheckIn.tsx` |
| Graduação | Elegibilidade por contagem de aulas desde a última promoção, histórico, promoção com transação, meta de aulas por grau | `backend/src/modules/graduations/graduations.routes.ts`, `frontend/src/pages/Graduations.tsx` |
| Usuários/Unidades | Gestão de vínculos por unidade, criação de unidades, ativação/desativação | `backend/src/modules/users/*`, `backend/src/modules/tenants/*` |
| Dashboard | KPIs de atletas (total, ativos, trancados, inativos) e distribuição por faixa | `frontend/src/pages/Dashboard.tsx` |

### Lacunas técnicas observadas
> Revisado em 28/12/2026: itens já atendidos foram removidos desta lista (testes/CI/migrations, rate limiting e bloqueio por tentativas, revogação de sessões, recuperação/troca de senha, RBAC em presença, soft delete e auditoria, data de check-in em fuso local, paginação de presença e elegibilidade no banco, validação de CPF/telefone, Docker e exportação CSV).

- **Sem verificação de e-mail** no cadastro de usuários (recuperação e troca de senha já existem).
- **Foto de atleta e logo da unidade ficam como base64 no banco** (sem armazenamento em objeto): cresce a linha e o payload de `/auth/me`.
- **Sem tracing e alertas** (ex.: Sentry/OpenTelemetry) — health check com banco, métricas básicas e logs estruturados já existem.
- **Sem tratamento de LGPD**: consentimento de responsável para menores, exportação e exclusão de dados pessoais.
- **Sem PWA/offline**: o check-in depende de internet e de tela desktop.
- **Sem exportação em PDF e sem gráficos históricos no dashboard** (exportação CSV de atletas e presença já existe).

---

## 2. Novas features — por área

Legenda de prioridade: **P0** = base/urgente, **P1** = alto impacto, **P2** = diferenciação, **P3** = inovação/experimental.

### 2.1 Gestão de atletas
| Feature | Descrição | Prioridade |
|---|---|---|
| Ficha completa do atleta | Página dedicada com dados, frequência, evolução de faixa, histórico de graduações, anotações e linha do tempo | P1 |
| Upload de foto | Armazenamento em objeto (S3/R2/local) com redimensionamento, em vez de URL externa | P1 |
| Importação/exportação CSV | Importar atletas em lote e exportar lista filtrada | P1 |
| Validação de CPF e telefone | Dígito verificador de CPF e máscara/validação BR | P1 |
| Soft delete + lixeira | Arquivar atleta sem perder histórico; restaurar | P1 |
| Documentos e atestado | Anexar atestado médico com validade e alerta de vencimento; termo de imagem; ficha de inscrição | P1 |
| Plano de saúde/lesões | Campo de restrições e observações de saúde com alerta visual no check-in | P2 |
| Duplicidade e mesclagem | Detectar atletas duplicados por CPF/e-mail/telefone e permitir mesclar | P2 |
| QR Code / crachá do atleta | Cartão com QR para check-in rápido e identificação | P2 |

### 2.2 Frequência e turmas
| Feature | Descrição | Prioridade |
|---|---|---|
| Check-in por QR Code ou tablet | Tela de quiosque na recepção; atleta escaneia o próprio QR | P1 |
| Grade semanal visual | Calendário semanal com turmas, ocupação e conflitos de horário | P1 |
| Validação de dia da turma | Impedir check-in em dia que a turma não acontece (hoje `daysOfWeek` é texto livre) | P1 |
| Capacidade e lista de espera | Limite de vagas por turma e fila de espera | P2 |
| Aulas experimentais | Fluxo de lead → aula experimental → matrícula, com origem do lead | P2 |
| Presença por aluno (visão do atleta) | Calendário de treinos do aluno e sequência de dias (streak) | P2 |
| Relatório de ocupação | Taxa de ocupação por turma, horário e instrutor; horários ociosos | P2 |
| Check-in offline (PWA) | Registrar presença sem internet e sincronizar depois | P2 |
| Ponto do instrutor | Registro de horas/aulas dadas por instrutor | P3 |

### 2.3 Graduação
| Feature | Descrição | Prioridade |
|---|---|---|
| Regras por faixa e idade | Faixas infantis (cinza/amarela/laranja/verde) com critérios próprios; hoje a meta é única por unidade | P1 |
| Critérios além da frequência | Tempo mínimo na faixa, desempenho em competição, avaliação técnica, comportamento | P1 |
| Mural de graduação | Tela de cerimônia com próximos elegíveis e histórico do mês | P2 |
| Certificado em PDF | Gerar certificado de graduação com marca da unidade | P2 |
| Simulador de progressão | "Se o atleta treinar X vezes/semana, chega ao próximo grau em..." | P2 |
| Histórico auditável | Registrar quem promoveu (hoje guarda o nome em texto), com vínculo ao usuário | P2 |

### 2.4 Financeiro e matrículas (módulo novo)
| Feature | Descrição | Prioridade |
|---|---|---|
| Planos e mensalidades | Planos (mensal, trimestral, anual), vencimentos, status de pagamento | P1 |
| Cobrança recorrente | Integração Pix/boleto/cartão (ex.: Asaas, Mercado Pago, Stripe) | P2 |
| Inadimplência | Painel de atrasos, régua de cobrança e bloqueio de acesso opcional | P2 |
| Contratos e termos | Geração de contrato de matrícula e controle de vigência | P2 |
| Despesas e fluxo de caixa | Lançamentos, categorias e DRE simples por unidade | P3 |
| Nota fiscal / recibo | Emissão de recibo e integração fiscal | P3 |

### 2.5 Comunicação e engajamento
| Feature | Descrição | Prioridade |
|---|---|---|
| WhatsApp integrado | Envio de lembretes de aula, avisos de graduação, aniversários e cobranças | P1 |
| Notificações internas | Central de avisos para equipe (ex.: atleta sem atestado, turma sem instrutor) | P1 |
| E-mail transacional | Boas-vindas, recuperação de senha, resumo semanal | P1 |
| Portal do aluno (PWA) | Aluno vê frequência, graduação, próximas aulas e avisos | P2 |
| Mural/feed da academia | Fotos, resultados de campeonatos, avisos e conquistas | P2 |
| Gamificação | Selos, sequência de treinos, ranking opcional por frequência | P2 |
| Convites e indicação | Link de indicação de aluno com rastreio de conversão | P3 |

### 2.6 Relatórios e inteligência de negócio
| Feature | Descrição | Prioridade |
|---|---|---|
| Dashboard analítico | Gráficos de evolução de matrículas, frequência por semana, retenção, faixas | P1 |
| Exportação PDF/CSV | Relatórios de atletas, presença, graduação e financeiro | P1 |
| Retenção e evasão | Taxa de retenção por coorte, tempo médio de vida do aluno, motivo de saída | P1 |
| Comparativo entre unidades | Visão consolidada para `SUPER_ADMIN` (matriz vs. filial) | P2 |
| Metas e alertas | Metas de captação/retenção e alertas quando indicador piora | P2 |
| Snapshot semanal por e-mail | Resumo automático para gestores | P2 |

### 2.7 Plataforma, segurança e operação
| Feature | Descrição | Prioridade |
|---|---|---|
| Testes + CI | Vitest (unit/integração) no backend, Playwright nos fluxos críticos, GitHub Actions | P0 |
| Migrations versionadas | Trocar `db push` por `prisma migrate` em produção | P0 |
| Rate limiting e lockout | `@fastify/rate-limit` em login/refresh e bloqueio progressivo | P0 |
| Auditoria | Tabela `AuditLog` (quem, o quê, quando, tenant, IP) para ações sensíveis | P0 |
| Sessões revogáveis | Guardar refresh tokens (hash) e permitir "sair de todos os dispositivos" | P1 |
| Recuperação de senha + 2FA | Fluxo por e-mail e TOTP opcional para admins | P1 |
| Soft delete global | `deletedAt` em atletas, turmas e usuários | P1 |
| Docker + deploy | Dockerfiles, `docker-compose.yml`, backup do PostgreSQL | P1 |
| Observabilidade | Sentry/OpenTelemetry, logs estruturados, health check com ping no banco | P1 |
| LGPD | Consentimento do responsável, política de privacidade, exportação/exclusão de dados | P1 |
| Acessibilidade e i18n | Navegação por teclado, contraste, textos centralizados | P2 |
| Tema escuro | Já há base de CSS variables; completar alternância | P2 |
| App mobile nativo | React Native/Expo reutilizando a API, ou PWA instalável | P3 |

---

## 3. Como usar Inteligência Artificial neste projeto

O stack atual (Fastify + Zod + Prisma) favorece uma camada de IA **no backend**, com chaves em variável de ambiente, escopo por tenant e revisão humana. A referência de mercado (BJJ Track, BJJ Control, Kmura, BJJ Play) aponta para três frentes: **copiloto de gestão**, **radar de evasão** e **comunicação assistida**.

### 3.1 Arquitetura sugerida para IA
- Módulo `backend/src/modules/ai/` com um cliente agnóstico de provedor (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` no `.env`, validados no `env.ts`).
- **Ferramentas (function calling) somente leitura e sempre filtradas por `tenantId`**: `listAthletes`, `attendanceStats`, `graduationCandidates`, `classOccupancy`, `retentionMetrics`.
- **Human-in-the-loop**: a IA propõe rascunhos/ações; nada é enviado ou alterado sem aprovação.
- **Guardrails**: limite de tokens/custo por tenant, cache de respostas, logs de uso, mascaramento de dados pessoais (CPF, telefone, e-mail) antes de enviar ao provedor, e registro em `AuditLog`.
- **Fallback determinístico**: se a IA falhar, a tela continua funcionando com regras/heurísticas.

### 3.2 Ideias de IA — priorizadas

| # | Feature de IA | O que faz | Como implementar no stack | Valor | Esforço |
|---|---|---|---|---|---|
| 1 | **Radar de evasão (churn)** | Sinaliza atletas "sumidos" (ex.: sem treinar há 14/21/30 dias), queda brusca de frequência, atestado vencido, trancamento longo | Começa como regra determinística em SQL (última presença, média de 4 semanas vs. 4 anteriores); depois modelo de risco explicável. Tela "Farol do Professor" com categorias: em ritmo / treinando pouco / sumido | Alto | Baixo |
| 2 | **Mensagens de reengajamento** | Gera rascunho de mensagem personalizada por atleta e motivo (sumiço, aniversário, graduação, retorno) para o professor aprovar e enviar | Prompt com contexto do atleta + template por tom; aprovação na UI; envio via WhatsApp/e-mail | Alto | Baixo |
| 3 | **Copiloto de gestão (perguntas em linguagem natural)** | "Quais turmas estão com menos de 50% de ocupação?", "Quem não treina há 30 dias?", "Quantos alunos aptos à graduação?" | LLM com tool calling sobre endpoints internos com escopo de tenant; resposta + gráfico/tabela | Alto | Médio |
| 4 | **Graduação assistida** | Combina frequência, tempo desde a última promoção, histórico, competições e anotações do professor para sugerir próximos graus e explicar o porquê | Estender `/api/graduations/eligible` com score e justificativa; regras por faixa/idade + resumo gerado por IA | Alto | Médio |
| 5 | **Resumo de evolução do atleta** | Relatório narrativo para pais/responsáveis ou para o próprio aluno (frequência, evolução, pontos de atenção) | Geração sob demanda a partir dos dados do atleta; exportação em PDF | Médio | Baixo |
| 6 | **Assistente de plano de aula / treino** | Sugere aquecimento, técnica e sparring conforme faixa, nível e objetivo da turma; periodização para competição | Prompt com catálogo de técnicas da academia; biblioteca editável pelo professor | Médio | Médio |
| 7 | **Transcrição e resumo de aula** | Professor grava áudio/vídeo curto no fim do treino; IA transcreve, resume os pontos ensinados e anexa à turma/atletas | Whisper/transcrição + resumo; armazenar em `ClassNote` | Médio | Médio |
| 8 | **OCR de documentos** | Ler ficha de inscrição ou atestado médico (foto/PDF) e pré-preencher o cadastro do atleta | Extração estruturada (visão/OCR) + validação Zod + revisão humana | Médio | Médio |
| 9 | **Busca semântica de atletas** | "alunos de faixa azul que treinam à noite e estão devendo atestado" | Embeddings ou filtros estruturados + LLM para traduzir a pergunta em filtros | Médio | Médio |
| 10 | **Marketing com a marca da unidade** | Legendas para Instagram, posts de graduação/campeonato e respostas a avaliações do Google usando branding do tenant | Prompt com `brandName`, `brandTagline`, `brandDescription`; aprovação antes de publicar | Médio | Baixo |
| 11 | **Atendimento a leads (chatbot)** | Responde dúvidas de horários, preços e aulas experimentais no site/WhatsApp e agenda visita | Base de conhecimento da unidade + handoff para humano; integração WhatsApp | Alto | Alto |
| 12 | **Alertas operacionais inteligentes** | Detecta anomalias: turma esvaziando, queda de frequência geral, instrutor sobrecarregado, pico de trancamentos | Job agendado + regras estatísticas; IA só para explicar e priorizar | Médio | Médio |
| 13 | **Recomendação de turma/horário** | Sugere à recepção a turma com melhor encaixe para o perfil e a rotina do aluno | Regras de horário/faixa + ranking simples | Médio | Baixo |
| 14 | **Análise de vídeo de luta (experimental)** | Estimativa de posições/pontuação e feedback técnico a partir de vídeo | Modelos de pose/visão computacional; alto custo e complexidade — validar como P&D | Alto (futuro) | Alto |
| 15 | **Previsão de demanda** | Estimar movimento por dia/horário para dimensionar equipe e horários | Série temporal simples sobre `Attendance` | Baixo/Médio | Médio |

### 3.3 Ordem recomendada para IA
1. **Radar de evasão** (regras + tela) — entrega valor imediato sem custo de LLM.
2. **Mensagens de reengajamento** — primeiro uso de LLM, com aprovação humana.
3. **Copiloto de gestão** — consolida o valor de IA sobre os dados já existentes.
4. **Graduação assistida e resumo de evolução** — aprofundam o diferencial pedagógico.
5. **OCR, transcrição e chatbot** — conforme demanda e maturidade operacional.

---

## 4. Roadmap sugerido

### Fase 1 — Fundação (P0)
- Testes + CI, migrations versionadas, rate limiting, auditoria, correção de RBAC em presença, correção de fuso na data de check-in, health check com banco.

### Fase 2 — Produto essencial (P1)
- Ficha do atleta, upload de foto, soft delete, validação de CPF, documentos/atestado, grade semanal, check-in por QR Code, relatórios/exportação, dashboard analítico, sessões revogáveis, recuperação de senha, LGPD, Docker/deploy.

### Fase 3 — IA de retenção e gestão (P1/P2)
- Radar de evasão, mensagens de reengajamento, copiloto de gestão, graduação assistida, resumo de evolução, alertas operacionais.

### Fase 4 — Expansão (P2/P3)
- Financeiro com cobrança recorrente, WhatsApp integrado, portal do aluno (PWA), gamificação, comparativo entre unidades, OCR/transcrição, chatbot de leads, análise de vídeo.

---

## 5. Quick wins (baixo esforço, impacto imediato)
1. Adicionar `requireRoles` nas rotas de presença e revisar permissões de `USER`.
2. Corrigir `toDateOnly` para usar data local (evitar deslocamento de dia).
3. Adicionar `@fastify/rate-limit` no login e no refresh.
4. Paginar a listagem de presença e trocar o cálculo de elegibilidade por agregação no banco.
5. Criar endpoint de resumo do dashboard (frequência da semana, aniversariantes, últimos check-ins) para enriquecer a tela inicial.
6. Exportar atletas e presença em CSV.
7. Implementar o "Farol do Professor" com regras simples de última presença (base do radar de evasão).
8. Adicionar trilha de auditoria mínima para exclusões e promoções.
