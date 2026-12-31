# KeyBJJ — Tarefas e Plano de Evolução

> **Parte 1 — Lacunas técnicas observadas:** seção `### Lacunas técnicas observadas` de `IDEIAS-FEATURES.md` (15 itens; 9 já atendidos e removidos do documento em 28/12/2026).
> **Parte 2 — Novas features:** seção `## 2. Novas features — por área` de `IDEIAS-FEATURES.md` — plano descritivo do que já pode ser implementado (seção 5 em diante).
> **Última revisão:** 29/12/2026 (Etapa 5 em andamento — itens 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10 e 5.11 concluídos; ver seções 11 e 12).

## Legenda de status

| Símbolo | Significado |
|---|---|
| ✅ | Concluído — implementado e localizado no código |
| 🟡 | Parcial — parte implementada, falta complemento |
| ⬜ | Pendente — não encontrado no código |

---

## 0. Avaliação de prioridade (24/12/2026)

Critérios: **impacto no negócio/risco** (segurança, perda de dados, indisponibilidade) × **esforço** × **dependências**.

| ID | Lacuna | Importância | Esforço | Decisão nesta rodada | Justificativa |
|---|---|---|---|---|---|
| **L02** | Lockout por tentativas de login | 🔴 Crítica | Baixo | **Implementado** | Força bruta em login é risco direto de conta; rate limit por IP não impede ataque distribuído. |
| **L10** | Health check com banco + observabilidade | 🔴 Crítica | Baixo | **Implementado (parcial)** | Sem health real o deploy não sabe se a API está saudável; logs com contexto aceleram diagnóstico. Sentry/OTel ficou para depois (exige dependência externa). |
| **L12** | Validação CPF/telefone/e-mail BR | 🟠 Alta | Baixo | **Implementado** | Dados inválidos contaminam cadastro, relatórios e integrações; correção barata e imediata. |
| **L04** | Troca de senha + verificação de e-mail | 🟠 Alta | Médio | **Implementado (parcial)** | `change-password` era o gap de segurança/UX; verificação de e-mail exige fluxo de token + política de bloqueio (maior impacto em contas existentes). |
| **L08** | Elegibilidade em memória | 🟠 Alta | Médio | **Implementado** | Consulta crescia linearmente com o histórico de presenças e podia degradar a tela de graduação. |
| **L01** | Testes, CI e migrations | 🟠 Alta | Médio | **Melhorado (parcial)** | CI agora valida migrations em Postgres limpo e o `.gitignore` não esconde mais `prisma/migrations`; testes unitários subiram de 16 → 49. Integração com banco e Playwright exigem ambiente/escopo maiores. |
| **L06** | Soft delete + auditoria | 🟠 Alta | Médio | **Validado** | Revisão confirmou que não há exclusão física em cascata de atleta/turma/usuário; auditoria cobre os módulos. Novos eventos de lockout/senha/exportação adicionados. Tela de auditoria no frontend segue opcional. |
| **L13** | Docker + backup | 🟠 Alta | Baixo | **Implementado (parcial)** | Dockerfiles, compose e scripts de backup/restore criados; falta smoke test real (daemon Docker não estava ativo). |
| **L15** | Exportação/relatórios + gráficos | 🟡 Média | Médio | **Implementado (parcial)** | CSV de atletas e presença entregue ponta a ponta; PDF e gráficos históricos ficam para a Etapa 3. |
| **L11** | LGPD | 🟡 Média | Alto | **Adiado** | Exige decisão jurídica (texto de consentimento/política) e desenho de retenção; melhor tratar em etapa dedicada. |
| **L09** | Upload de foto / logo fora do base64 | 🟡 Média | Alto | **Adiado** | Depende de definição de storage (local/S3/R2) e migração de dados; não é bloqueante. |
| **L14** | PWA / check-in offline | 🟡 Média | Alto | **Adiado** | Requer service worker, fila offline e resolução de conflitos; maior superfície de risco. |
| **L03** | Sessões revogáveis | — | — | **Nada a fazer** | Já resolvido no código. |
| **L05** | RBAC em presença | — | — | **Nada a fazer** | Já resolvido no código. |
| **L07** | Data de check-in em UTC | — | — | **Nada a fazer** | Já resolvido no código. |

### Verificação executada nesta rodada

- `backend`: `npx prisma generate` + `npm run build` + `npm test` → **9 arquivos, 49 testes verdes** (eram 16).
- `frontend`: `npm run build` → **build OK**.
- `npx prisma validate` → **schema válido**.
- `docker compose config --quiet` → **sintaxe válida** (daemon Docker não estava rodando; build/execução não testados).
- **Não verificado:** aplicação da migration em banco real, chamadas HTTP ao vivo, UI no navegador.

---

## 1. Quadro-resumo das lacunas → tarefas

| ID | Lacuna (texto original) | Status atual | Etapa |
|---|---|---|---|
| **L01** | Sem testes automatizados, sem CI e sem migrations versionadas (`prisma db push`) | 🟡 Parcial | 1 (e fechamento na 3) |
| **L02** | Sem rate limiting em login/refresh e sem bloqueio por tentativas | ✅ Concluído | 1 |
| **L03** | Refresh token sem revogação/lista de sessões | ✅ Concluído | 1 |
| **L04** | Sem recuperação/troca de senha e sem verificação de e-mail | 🟡 Parcial | 1 |
| **L05** | RBAC incompleto em presença (`check-in`/`delete` sem `requireRoles`) | ✅ Concluído | 1 |
| **L06** | Exclusões físicas em cascata; sem soft delete nem trilha de auditoria | ✅ Concluído | 2 |
| **L07** | Data de check-in em UTC (`toDateOnly` com `toISOString()`) | ✅ Concluído | 1 |
| **L08** | Listagem de presença limitada a 300 registros; elegibilidade carrega tudo em memória | ✅ Concluído | 2 |
| **L09** | Foto de atleta é só URL; logo fica como base64 no banco | 🟡 Parcial | 2 |
| **L10** | Sem observabilidade; health check não valida o banco | 🟡 Parcial | 1 |
| **L11** | Sem tratamento de LGPD (consentimento, exportação, exclusão) | ⬜ Pendente | 2 |
| **L12** | Sem validação de CPF (só dígitos) e de e-mail/telefone BR | ✅ Concluído | 2 |
| **L13** | Sem Docker (apesar do `startup-project.md` pedir `docker-compose.yml` e Dockerfiles) | 🟡 Parcial | 2 |
| **L14** | Sem PWA/offline (check-in depende de internet e tela desktop) | ⬜ Pendente | 3 |
| **L15** | Sem exportação/relatórios (CSV, PDF) e sem gráficos históricos no dashboard | 🟡 Parcial | 3 |

**Resumo:** 7 concluídas · 6 parciais · 2 pendentes.

### Evidências do status atual (verificadas no código)

- **L01:** `backend/vitest.config.ts` + `backend/tests/` (9 arquivos, 49 testes); `.github/workflows/ci.yml` com Postgres 16 como service, `prisma migrate deploy` em banco limpo, build e testes; migrations em `backend/prisma/migrations/` (inicial + `20261224000000_lockout_and_attendance_index`); `.gitignore` não ignora mais `prisma/migrations/`. **Falta:** testes de integração com banco, Playwright, cobertura mínima, remover `db push` do fluxo de produção.
- **L02:** campos `failedLoginAttempts`/`lockedUntil` no `User`; `backend/src/utils/lockout.ts` (5 falhas → 15 min; 10 falhas → 1 h); login retorna `429` + `Retry-After`, zera contador no sucesso e audita `auth.login_blocked`/`auth.login_failed`; `tests/lockout.test.ts`.
- **L03:** modelo `RefreshToken`, `token.service.ts` com rotação/revogação por `jti`, `POST /auth/logout-all`, revogação em troca/reset de senha.
- **L04:** `POST /auth/change-password` (autenticado, valida senha atual, revoga sessões, audita) + `ChangePasswordModal` no header + `changePasswordBodySchema` com testes. `forgot-password`/`reset-password` já existiam. **Falta:** verificação de e-mail (`emailVerifiedAt`, token, rota) e definição de política de bloqueio.
- **L05:** `requireRoles(['SUPER_ADMIN','TENANT_ADMIN','MANAGER'])` em `POST /api/attendance/check-in` e `DELETE /api/attendance/:id`.
- **L06:** `deletedAt` em `Athlete`, `ClassGroup` e `User`; rotas de restore; `AuditLog` + `recordAudit` em athletes, classes, attendance, auth, graduations, tenants e users; revisão confirmou ausência de exclusão física em cascata de atleta/turma/usuário (o `DELETE /api/attendance/:id` é o "desfazer check-in", intencional). Novos eventos: `auth.login_blocked`, `auth.change_password`, `auth.change_password_failed`, `athlete.export`, `attendance.export`. **Falta (opcional):** tela de consulta de auditoria no frontend.
- **L07:** `backend/src/utils/date.ts` usa `formatLocalDate` e `toDateOnly` com `Date.UTC` a partir de `YYYY-MM-DD`; testes em `tests/date.test.ts`.
- **L08:** `GET /api/attendance` paginado; `GET /api/graduations/eligible` agora agrega no banco (`graduations.service.ts`: `groupBy` + SQL com `MAX(promoted_at)`), sem carregar presenças em memória; índice `attendances(tenant_id, athlete_id, check_in_date)`; `tests/graduations.service.test.ts`.
- **L09:** foto do atleta agora é arquivo em `backend/uploads/` (servido em `/uploads/`, enviada por `POST /api/athletes/:id/photo`), com migração da foto antiga; `brandLogoData` continua base64 no modelo `Tenant` e no payload de `/auth/me`. **Falta:** logo da unidade fora do base64 e testes de upload.
- **L10:** `GET /health` e `GET /health/ready` executam `SELECT 1` e retornam `503` se o banco cair; `GET /health/live` (liveness); `GET /metrics` com contadores básicos; `LOG_LEVEL` em `env.ts`; `x-request-id` propagado; logs autenticados com `userId`/`tenantId`; `tests/health.test.ts`. **Falta:** Sentry/OpenTelemetry e documentação de alertas.
- **L11:** nenhuma referência a LGPD/consentimento/exportação de dados pessoais.
- **L12:** `backend/src/utils/validation.ts` (`isValidCpf`, `isValidBrazilianPhone`, normalização) aplicado em `athletes.schemas.ts`; `frontend/src/utils/masks.ts` + máscaras/validação no `AthleteModal`; `tests/validation.test.ts` e `tests/athletes.schemas.test.ts`.
- **L13:** `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml` (Postgres no host via `host.docker.internal`), `scripts/backup-db.sh` e `scripts/restore-db.sh`; `docker compose config` válido. **Falta:** smoke test `docker compose up --build` e teste real de backup/restore.
- **L14:** sem `manifest`, service worker ou estratégia offline.
- **L15:** `GET /api/athletes/export` e `GET /api/attendance/export` (CSV com `;`, BOM e proteção contra CSV injection) + `downloadFile` no frontend + botões "Exportar CSV" em Atletas e Check-in; `tests/csv.test.ts`. **Falta:** PDF, gráficos históricos no dashboard e endpoint de resumo.

---

## 2. Tarefas por etapa

### ETAPA 1 — Fundação: qualidade, segurança e operação

#### L01 — Testes automatizados, CI e migrations versionadas 🟡
- [ ] **L01.1** Adicionar testes de integração no backend (rotas + Prisma) com banco de teste isolado (Postgres em serviço do GitHub Actions ou `TEST_DATABASE_URL`).
- [ ] **L01.2** Criar `backend/tests/integration/` cobrindo: login/refresh/logout-all, RBAC de presença, check-in/desfazer, soft delete/restore de atleta, elegibilidade de graduação.
- [x] **L01.3** Atualizar `.github/workflows/ci.yml`: Postgres 16 como service, `prisma migrate deploy` em banco limpo, build e testes. *(Pendente: publicar cobertura.)*
- [ ] **L01.4** Remover `prisma db push` do fluxo de produção (manter só em dev, se necessário) e documentar `prisma migrate deploy` no `README.md`. *(README atualizado; script `prisma:push` ainda existe.)*
- [ ] **L01.5** Definir cobertura mínima (ex.: 60% em `utils/` e `modules/`) e falhar o CI abaixo do limite.
- [ ] **L01.6** (Fechamento na Etapa 3) Adicionar Playwright para os fluxos críticos: login, check-in, cadastro de atleta, promoção de faixa.

**Critérios de aceite:** CI verde com testes unitários + integração + build; nenhuma referência a `db push` em produção; migration inicial aplicável em banco limpo.

#### L02 — Rate limiting e bloqueio por tentativas ✅
- [x] **L02.1** Lockout progressivo por conta (5 falhas → 15 min; 10 falhas → 1 h), persistido em `User.failedLoginAttempts`/`lockedUntil` e registrado em `AuditLog`.
- [x] **L02.2** Bloqueio por conta + rate limit por IP já existente; contador zerado em login bem-sucedido.
- [x] **L02.3** Mensagem genérica de erro e retorno `429` com `Retry-After`.
- [x] **L02.4** Testes unitários da política de lockout (`tests/lockout.test.ts`). *(Integração HTTP fica em L01.2.)*

**Critérios de aceite:** após N tentativas inválidas, a conta é bloqueada temporariamente; login válido zera o contador; testes cobrem o fluxo.

#### L03 — Sessões revogáveis ✅ (validar)
- [ ] **L03.1** Revisar e cobrir com testes de integração: rotação de refresh token, revogação por `jti`, `POST /auth/logout-all`, revogação em troca/reset de senha. *(Depende de L01.1.)*
- [ ] **L03.2** (Opcional) Tela "Sessões ativas" no frontend listando dispositivos/IP/último uso, com botão "sair de todos os dispositivos".

**Critérios de aceite:** refresh token revogado não é aceito; logout-all invalida todas as sessões do usuário; teste de regressão no CI.

#### L04 — Recuperação/troca de senha e verificação de e-mail 🟡
- [x] **L04.1** `POST /auth/change-password` (autenticado, exige senha atual, revoga todas as sessões) + modal no header do frontend.
- [ ] **L04.2** Adicionar verificação de e-mail: campo `emailVerifiedAt` no `User`, tabela `EmailVerificationToken`, envio via `nodemailer`, rota `POST /auth/verify-email` e reenvio.
- [ ] **L04.3** Definir política: bloquear login de usuário não verificado? (recomendado: apenas avisar/limitar, para não travar contas existentes — decidir e documentar).
- [x] **L04.4** Testes de schema de `change-password` (`tests/schemas.test.ts`); forgot/reset já cobertos. *(Integração HTTP e verify-email pendentes.)*

**Critérios de aceite:** usuário consegue trocar senha autenticado; e-mail de verificação é enviado e validado; tokens expiram e são de uso único.

#### L05 — RBAC em presença ✅ (validar)
- [ ] **L05.1** Cobrir com testes de integração que `USER` recebe `403` em `POST /api/attendance/check-in` e `DELETE /api/attendance/:id`, e que `MANAGER`/`TENANT_ADMIN`/`SUPER_ADMIN` têm acesso. *(Depende de L01.1.)*
- [ ] **L05.2** Revisar todas as rotas de presença e documentar a matriz de permissões no `README.md`.

**Critérios de aceite:** testes de RBAC verdes; matriz de permissões documentada.

#### L07 — Data de check-in em UTC ✅ (validar)
- [x] **L07.1** `tests/date.test.ts` cobre data local e conversão date-only; ampliar para fuso `America/Sao_Paulo` explícito se necessário.
- [x] **L07.2** Revisão dos usos de `toISOString()`/`toDateOnly` no backend: datas date-only usam `toDateOnly`/`formatLocalDate`.

**Critérios de aceite:** testes de fuso verdes; nenhum uso de `toISOString()` para derivar data-only.

#### L10 — Observabilidade e health check com banco 🟡
- [x] **L10.1** `GET /health` e `GET /health/ready` executam `SELECT 1` e retornam `503` se o banco cair; `GET /health/live` como liveness.
- [x] **L10.2** Logs estruturados com `requestId` (`x-request-id` propagado), `tenantId`/`userId` em requisições autenticadas e `LOG_LEVEL` configurável.
- [ ] **L10.3** Integrar Sentry (backend e frontend) ou OpenTelemetry, com `SENTRY_DSN`/`OTEL_*` no `env.ts` e `.env.example` (opcional em dev).
- [ ] **L10.4** Métricas básicas (latência, taxa de erro, requisições por rota) e alertas mínimos documentados. *(Contadores em `/metrics` implementados; alertas pendentes.)*
- [x] **L10.5** Testes unitários do payload de health (`tests/health.test.ts`) e documentação no `README.md`.

**Critérios de aceite:** `/health` reflete o estado do banco; erros são rastreados com contexto; variáveis documentadas no `.env.example`.

---

### ETAPA 2 — Integridade de dados, privacidade e operação

#### L06 — Soft delete global e trilha de auditoria ✅
- [x] **L06.1** Revisão das rotas `DELETE`/`deleteMany`: atleta/turma/usuário usam `deletedAt`; `DELETE /api/attendance/:id` é desfazer check-in (intencional); `tenantUser.delete` remove apenas vínculo de usuário arquivado.
- [x] **L06.2** `deletedAt` aplicado nas consultas de atletas, turmas e usuários.
- [x] **L06.3** `recordAudit` cobre athletes, classes, attendance, auth, graduations, tenants e users; adicionados eventos de lockout, troca de senha e exportação.
- [ ] **L06.4** (Opcional) Tela/consulta de auditoria no frontend (filtros por ação, entidade, usuário, período) para admins — endpoint `GET /api/audit` já existe.
- [ ] **L06.5** Testes de integração: exclusão lógica preserva presenças/histórico; restore funciona; auditoria é gravada. *(Depende de L01.1.)*

**Critérios de aceite:** nenhuma exclusão física de atleta/turma/usuário; toda ação sensível gera `AuditLog`; lixeira/restore funcional.

#### L08 — Paginação de presença e agregação de elegibilidade ✅
- [x] **L08.1** Listagem de presença paginada (`page`/`pageSize`/`total`/`totalPages`), sem limite fixo de 300.
- [x] **L08.2** `GET /api/graduations/eligible` agrega no banco (`groupBy` + SQL) sem carregar presenças em memória.
- [x] **L08.3** Índice `attendances(tenant_id, athlete_id, check_in_date)` criado na migration `20261224000000_lockout_and_attendance_index`.
- [ ] **L08.4** Teste de performance/carga com volume representativo (ex.: 50k presenças) — paridade funcional coberta por testes unitários (`tests/graduations.service.test.ts`).

**Critérios de aceite:** elegibilidade calculada no banco; memória constante; paginação de presença testada; tempos medidos antes/depois.

#### L09 — Upload de foto de atleta e logo fora do base64 🟡
- [x] **L09.1** Definir armazenamento (local em dev / S3 ou R2 em produção) com variáveis no `env.ts` e `.env.example`. *(Armazenamento local em `backend/uploads/`, servido em `/uploads/`; pasta fora do versionamento pelo `.gitignore`.)*
- [x] **L09.2** Endpoint de upload de foto do atleta com validação de tipo/tamanho e redimensionamento (ex.: `sharp`), retornando URL; manter `photoUrl` no modelo. *(Redução para até 640 px e JPEG no navegador; validação de tipo e limite de 5 MB no servidor — ver item 4.4.)*
- [ ] **L09.3** Migrar logo da unidade de `brandLogoData` (base64) para armazenamento em objeto, guardando apenas a URL; ajustar `/auth/me` e o branding público para não trafegar base64.
- [x] **L09.4** Migration de dados para logos existentes (se houver) e fallback para o formato antigo durante a transição. *(Fotos de atletas migradas por `backend/prisma/migrate-athlete-photos.ts`; logos seguem pendentes com o item L09.3.)*
- [ ] **L09.5** Testes de upload (tipo inválido, tamanho excedido) e de payload de `/auth/me` sem base64.

**Critérios de aceite:** fotos e logos servidos por URL; `/auth/me` leve; uploads validados e redimensionados.

#### L11 — LGPD ⬜
- [ ] **L11.1** Consentimento de responsável para menores: campos de consentimento (data, responsável, versão do termo) no atleta e registro em auditoria.
- [ ] **L11.2** Página de política de privacidade e termo de uso (frontend público).
- [ ] **L11.3** Exportação de dados pessoais do atleta (JSON/CSV) sob demanda, com autorização e auditoria.
- [ ] **L11.4** Exclusão/anonimização de dados pessoais (direito ao esquecimento), preservando registros agregados/obrigatórios.
- [ ] **L11.5** Documentar retenção de dados e responsabilidades (DPO/encarregado) no `README.md`.

**Critérios de aceite:** consentimento registrado; exportação e exclusão funcionais e auditadas; política publicada.

#### L12 — Validação de CPF, e-mail e telefone BR ✅
- [x] **L12.1** Validação de CPF com dígitos verificadores (`backend/src/utils/validation.ts`) aplicada nos schemas Zod de atleta.
- [x] **L12.2** Validação e normalização de telefone brasileiro (DDD + 8/9 dígitos) e máscara no frontend (`frontend/src/utils/masks.ts`).
- [x] **L12.3** E-mail validado por Zod nos schemas de atleta/usuário com mensagens claras.
- [x] **L12.4** Testes unitários (`tests/validation.test.ts`, `tests/athletes.schemas.test.ts`).

**Critérios de aceite:** CPF inválido é rejeitado; telefone/e-mail normalizados e validados; testes verdes.

#### L13 — Docker, deploy e backup 🟡
- [x] **L13.1** `backend/Dockerfile` (multi-stage) e `frontend/Dockerfile` (build + Nginx com fallback SPA).
- [x] **L13.2** `docker-compose.yml` com backend e frontend (Postgres no host via `host.docker.internal`, conforme `startup-project.md`), healthcheck e `env_file`.
- [x] **L13.3** Scripts `scripts/backup-db.sh` e `scripts/restore-db.sh` (`pg_dump`/`pg_restore`).
- [ ] **L13.4** Rodar `docker compose up --build` como teste de fumaça e validar backup/restore em ambiente de teste. *(Documentação no `README.md` já atualizada; daemon Docker não estava ativo na execução.)*

**Critérios de aceite:** `docker compose up` sobe a stack funcional; backup/restore testado; documentação atualizada.

---

### ETAPA 3 — Experiência, entrega e fechamento

#### L14 — PWA e check-in offline ⬜
- [ ] **L14.1** Adicionar `manifest.webmanifest`, ícones e service worker (ex.: `vite-plugin-pwa`) no frontend.
- [ ] **L14.2** Cache do app shell e das telas de check-in; fila local (IndexedDB) para check-ins feitos offline.
- [ ] **L14.3** Sincronização ao voltar a conexão, com resolução de conflitos (ex.: check-in duplicado no mesmo dia/turma) e feedback ao usuário.
- [ ] **L14.4** Ajustar a tela de check-in para tablet (toque, alvos maiores) e testar instalação do PWA.
- [ ] **L14.5** Testes manuais/documentados de offline → online e teste automatizado da fila de sincronização.

**Critérios de aceite:** app instalável; check-in funciona offline e sincroniza sem duplicar; tela utilizável em tablet.

#### L15 — Exportação/relatórios (CSV/PDF) e gráficos no dashboard 🟡
- [x] **L15.1** Endpoints de exportação CSV: atletas (filtros atuais) e presença (período/turma/atleta).
- [ ] **L15.2** Exportação PDF de relatórios selecionados (ex.: lista de presença, histórico de graduação) com marca da unidade.
- [x] **L15.3** Botões de exportação CSV nas telas de Atletas e Check-in, respeitando permissões e registrando auditoria.
- [ ] **L15.4** Gráficos históricos no dashboard (evolução de atletas, frequência por semana, distribuição por faixa) com biblioteca leve (ex.: `recharts`).
- [ ] **L15.5** Endpoint de resumo do dashboard (frequência da semana, aniversariantes, últimos check-ins) e testes.

**Critérios de aceite:** exportações respeitam filtros e RBAC; PDFs com branding; dashboard com gráficos alimentados por dados reais.

#### Fechamento (parte final da L01)
- [ ] **L01.6** Playwright nos fluxos críticos (login, check-in, cadastro de atleta, promoção de faixa) rodando no CI.
- [ ] **L01.7** Revisão final: atualizar status de todas as tarefas neste arquivo, `README.md` e `.env.example`.
- [ ] **L01.8** Rodar `npm run build` e `npm test` (backend + frontend) e registrar evidências.

**Critérios de aceite:** suíte E2E verde no CI; documentação e status atualizados; build limpo.

---

## 3. Plano de execução

### 3.1 Etapa 1 — Fundação: qualidade, segurança e operação

**Objetivo:** consolidar a base P0 — testes/CI/migrations, proteção de autenticação, sessões, recuperação de senha, RBAC, fuso e observabilidade — sem adicionar features novas.

**Pré-requisitos:**
- Acesso a um PostgreSQL de teste (local ou container) para testes de integração.
- Branch de trabalho e CI habilitado no GitHub.

**Ordem de execução (dependências):**

1. **L01 (parte 1)** — testes de integração + CI com Postgres + migrations. *Primeiro, porque tudo o mais será validado por essa base.*
2. **L05 e L07 (validação)** — escrever testes de RBAC de presença e de fuso; corrigir se algo falhar.
3. **L03 (validação)** — testes de rotação/revogação de refresh token e `logout-all`.
4. **L02** — lockout progressivo (depende do modelo/migration criado em L01). ✅
5. **L04** — `change-password` + verificação de e-mail (depende de migration e de testes de auth de L01/L03). 🟡
6. **L10** — health check com banco, logs estruturados e Sentry/OTel (pode rodar em paralelo a L02/L04). 🟡

**Entregáveis:**
- CI com Postgres service, testes unitários + integração e cobertura mínima.
- Migration incremental para lockout e verificação de e-mail.
- Endpoints `change-password`, `verify-email`, health check com banco.
- `.env.example` e `README.md` atualizados (variáveis de observabilidade, fluxo de migrations).

**Validação da etapa:**
- `npm run build` e `npm test` verdes no backend e no frontend.
- Testes de integração cobrindo login/refresh/logout-all, RBAC de presença, check-in e fuso.
- `/health` retorna `503` com banco indisponível e `200` com banco disponível.

**Riscos e mitigação:**
- *Testes de integração lentos/frágeis* → banco dedicado por execução, transações de rollback ou limpeza entre testes.
- *Verificação de e-mail bloquear contas existentes* → aplicar apenas como aviso/limite, não bloquear login (L04.3).
- *Lockout virar vetor de DoS* → bloqueio por conta + IP, com expiração e desbloqueio administrativo.

**Definição de pronto (DoD):** todos os itens da Etapa 1 marcados, CI verde, migrations aplicáveis em banco limpo, documentação atualizada.

**Esforço estimado:** 3–5 dias de desenvolvimento.

---

### 3.2 Etapa 2 — Integridade de dados, privacidade e operação

**Objetivo:** eliminar perda de dados (soft delete/auditoria), otimizar consultas críticas, tirar binários do banco, atender LGPD, validar dados brasileiros e tornar o deploy reproduzível com Docker e backup.

**Pré-requisitos:**
- Etapa 1 concluída (CI, migrations, testes de integração).
- Definição do provedor de armazenamento de objetos (local/S3/R2) para L09.
- Definição jurídica/operacional do texto de consentimento e política de privacidade para L11.

**Ordem de execução (dependências):**

1. **L06** — auditoria de exclusões + padronização de `deletedAt` + cobertura de `recordAudit` + tela de auditoria. ✅ (tela opcional)
2. **L08** — agregação de elegibilidade no banco + índices + teste de performance. ✅
3. **L12** — validação de CPF/telefone/e-mail. ✅
4. **L09** — upload de foto e logo em objeto (depende de L01 para migration e de decisão de storage). ⬜
5. **L11** — LGPD: consentimento, política, exportação e exclusão/anonimização. ⬜
6. **L13** — Dockerfiles, `docker-compose.yml` e backup/restore. 🟡 (falta smoke test)

**Entregáveis:**
- Nenhuma exclusão física em cascata; lixeira/restore e auditoria completas.
- `/api/graduations/eligible` com agregação no banco e índices.
- Upload de foto/logo com armazenamento em objeto e `/auth/me` sem base64.
- Fluxos LGPD (consentimento, exportação, exclusão/anonimização) e política publicada.
- Validação de CPF/telefone/e-mail com testes.
- `docker-compose.yml`, Dockerfiles e script de backup documentados.

**Validação da etapa:**
- Testes de integração de soft delete/restore/auditoria e de validação de CPF/telefone.
- Teste de performance da elegibilidade com volume representativo (antes/depois).
- `docker compose up` sobe a stack e o health check fica verde.
- Backup e restore executados com sucesso em ambiente de teste.

**Riscos e mitigação:**
- *Migration de logos base64* → manter fallback de leitura do formato antigo durante a transição.
- *Mudança de comportamento em exclusões* → testes de regressão e revisão da matriz de permissões.
- *Escopo LGPD maior que o previsto* → entregar em incrementos (consentimento → exportação → exclusão) e validar com o responsável legal.

**Definição de pronto (DoD):** todos os itens da Etapa 2 marcados, testes verdes, `docker compose up` funcional, documentação e `.env.example` atualizados.

**Esforço estimado:** 5–8 dias de desenvolvimento.

---

### 3.3 Etapa 3 — Experiência, entrega e fechamento

**Objetivo:** entregar valor visível ao usuário (PWA/offline, exportações e gráficos) e fechar a qualidade ponta a ponta com E2E e revisão final.

**Pré-requisitos:**
- Etapas 1 e 2 concluídas.
- Definição dos relatórios prioritários (quais PDFs/CSVs) e dos indicadores do dashboard.

**Ordem de execução (dependências):**

1. **L15** — exportação CSV/PDF + endpoint de resumo + gráficos no dashboard. 🟡 (CSV entregue)
2. **L14** — PWA + fila offline de check-in. ⬜
3. **L01.6** — Playwright nos fluxos críticos (depende de L14/L15 para cobrir as telas finais). ⬜
4. **L01.7/L01.8** — revisão final de status, documentação e evidências de build/testes. ⬜

**Entregáveis:**
- Exportações CSV/PDF com filtros, RBAC e auditoria; gráficos históricos no dashboard.
- PWA instalável com check-in offline e sincronização sem duplicidade.
- Suíte Playwright no CI cobrindo login, check-in, cadastro de atleta e promoção de faixa.
- `tasks.md`, `README.md` e `.env.example` atualizados.

**Validação da etapa:**
- Exportações conferidas contra os filtros da tela; PDFs com branding da unidade.
- Teste manual documentado de offline → online no check-in (sem duplicar registros).
- Playwright verde no CI; `npm run build` e `npm test` limpos.

**Riscos e mitigação:**
- *Conflitos de sincronização offline* → chave de idempotência (atleta + turma + data) e resolução no servidor.
- *PWA com cache desatualizado* → versionamento do service worker e estratégia de atualização.
- *Gráficos pesados* → biblioteca leve e agregação no backend.

**Definição de pronto (DoD):** todos os itens da Etapa 3 marcados, E2E verde no CI, documentação e status finais atualizados.

**Esforço estimado:** 4–6 dias de desenvolvimento.

---

## 4. Visão geral do cronograma

| Etapa | Foco | Tarefas | Esforço estimado |
|---|---|---|---|
| **1** | Fundação: qualidade, segurança e operação | L01 (parte 1), L02, L03, L04, L05, L07, L10 | 3–5 dias |
| **2** | Integridade de dados, privacidade e operação | L06, L08, L09, L11, L12, L13 | 5–8 dias |
| **3** | Experiência, entrega e fechamento | L14, L15, L01 (fechamento) | 4–6 dias |

**Total estimado:** 12–19 dias de desenvolvimento.

> **Regra de avanço:** uma etapa só é considerada concluída quando todos os seus critérios de aceite e o DoD estiverem atendidos e o CI estiver verde. Itens marcados como ✅ devem ser apenas validados com testes de regressão, não reimplementados.

---

# PARTE 2 — Plano de novas features (IDEIAS-FEATURES.md §2)

> **Revisão:** 28/12/2026. Plano descritivo, sem jargões técnicos, do que já pode ser construído com o sistema atual.
> **Regra:** só entra como tarefa o que depende apenas do próprio sistema. O que depende de serviço externo fica listado à parte (seção 5.2).

## 5. Critério de seleção

### 5.1 O que já está pronto (não entra como tarefa)

| Item da seção 2 | Situação |
|---|---|
| Validação de CPF e telefone (2.1) | ✅ Já funciona no cadastro de alunos |
| Exportação em planilha de alunos e presenças (2.6) | ✅ Já funciona nas telas de Alunos e Check-in |
| Arquivar aluno sem perder histórico (2.1) | ✅ Já existe; o aluno arquivado sai da lista e o histórico é preservado |
| Testes, CI, migrations, rate limiting, auditoria, sessões revogáveis, recuperação de senha, Docker (2.7) | ✅ Já atendidos na Parte 1 |
| Arquivar turmas e usuários (2.7) | ✅ Já existe no servidor |
| Ficha do aluno, lixeira, importação por planilha, foto no servidor, documentos/atestado, saúde e lesões, duplicados/mesclagem e cartão com QR Code (2.1) | ✅ Entregues na Etapa 4 (28/12/2026) |

### 5.2 O que depende de serviço externo (fica para depois)

| Item | Por que fica para depois |
|---|---|
| Cobrança recorrente por Pix, boleto ou cartão (2.4) | Exige contrato e credenciais de um meio de pagamento |
| Nota fiscal integrada (2.4) | Exige integração com o sistema fiscal da prefeitura |
| Envio automático por WhatsApp (2.5) | Exige conta em provedor oficial do WhatsApp; a versão "abrir conversa com mensagem pronta" entra no plano |
| Monitoramento de erros na nuvem (2.7) | Exige conta/serviço externo; já previsto em L10.3 |
| Armazenamento em nuvem de fotos e documentos (2.1) | Exige conta em serviço de armazenamento; a versão guardando no próprio servidor entra no plano |
| Aplicativo nativo para celular (2.7) | Projeto separado; a versão instalável pelo navegador (celular e tablet) entra no plano |

### 5.3 Itens já previstos na Parte 1 (referenciar, não repetir)

- Testes de integração, testes de ponta a ponta e cobertura (L01)
- Verificação de e-mail (L04.2)
- Monitoramento na nuvem e alertas (L10.3 e L10.4)
- LGPD (L11)
- Teste de instalação com Docker (L13.4)
- Aplicativo instalável e check-in sem internet (L14)
- Relatórios em PDF e gráficos do painel (L15.2 e L15.4)

## 6. Quadro-resumo das novas features

| # | Feature | Área | Prioridade | Etapa |
|---|---|---|---|---|
| 4.1 | Ficha completa do aluno | Alunos | P1 | 4 |
| 4.2 | Lixeira de alunos | Alunos | P1 | 4 |
| 4.3 | Importação de alunos por planilha | Alunos | P1 | 4 |
| 4.4 | Foto do aluno guardada no próprio sistema | Alunos | P1 | 4 |
| 4.5 | Documentos e atestado médico com validade e alerta | Alunos | P1 | 4 |
| 4.6 | Plano de saúde e lesões com alerta no check-in | Alunos | P2 | 4 |
| 4.7 | Duplicidade e mesclagem de alunos | Alunos | P2 | 4 |
| 4.8 | Cartão do aluno com QR Code | Alunos | P2 | 4 |
| 5.1 | Dias da turma estruturados e bloqueio de check-in em dia errado | Turmas e presença | P1 | 5 |
| 5.2 | Grade semanal visual | Turmas e presença | P1 | 5 |
| 5.3 | Check-in por QR Code e modo quiosque | Turmas e presença | P1 | 5 |
| 5.4 | Capacidade da turma e lista de espera | Turmas e presença | P2 | 5 |
| 5.5 | Aulas experimentais | Turmas e presença | P2 | 5 |
| 5.6 | Presença por aluno: calendário e sequência de treinos | Turmas e presença | P2 | 5 |
| 5.7 | Relatório de ocupação | Turmas e presença | P2 | 5 |
| 5.8 | Ponto do instrutor | Turmas e presença | P3 | 5 |
| 5.9 | Regras de graduação por faixa e idade | Graduação | P1 | 5 |
| 5.10 | Critérios além da frequência | Graduação | P1 | 5 |
| 5.11 | Histórico de graduação com responsável vinculado | Graduação | P2 | 5 |
| 5.12 | Mural de graduação | Graduação | P2 | 5 |
| 5.13 | Certificado de graduação em PDF | Graduação | P2 | 5 |
| 5.14 | Simulador de progressão | Graduação | P2 | 5 |
| 6.1 | Planos e mensalidades | Financeiro | P1 | 6 |
| 6.2 | Inadimplência | Financeiro | P2 | 6 |
| 6.3 | Contratos e termos | Financeiro | P2 | 6 |
| 6.4 | Despesas e fluxo de caixa | Financeiro | P3 | 6 |
| 6.5 | Recibos | Financeiro | P3 | 6 |
| 6.6 | Notificações internas | Comunicação | P1 | 6 |
| 6.7 | E-mail transacional | Comunicação | P1 | 6 |
| 6.8 | Resumo semanal por e-mail | Comunicação | P2 | 6 |
| 6.9 | WhatsApp com mensagem pronta | Comunicação | P1 | 6 |
| 6.10 | Mural e feed da academia | Engajamento | P2 | 6 |
| 6.11 | Gamificação | Engajamento | P2 | 6 |
| 6.12 | Convites e indicação | Engajamento | P3 | 6 |
| 6.13 | Portal do aluno | Engajamento | P2 | 6 |
| 7.1 | Painel analítico com gráficos | Relatórios | P1 | 7 |
| 7.2 | Relatórios em PDF | Relatórios | P1 | 7 |
| 7.3 | Retenção e evasão | Relatórios | P1 | 7 |
| 7.4 | Comparativo entre unidades | Relatórios | P2 | 7 |
| 7.5 | Metas e alertas | Relatórios | P2 | 7 |
| 7.6 | Acessibilidade e idioma | Plataforma | P2 | 7 |
| 7.7 | Tema escuro | Plataforma | P2 | 7 |
| 7.8 | Verificação em duas etapas | Plataforma | P1 | 7 |

> **Situação em 28/12/2026:** Etapa 4 concluída (itens 4.1 a 4.8 marcados na seção 7). Etapas 5, 6 e 7 ainda não iniciadas.

## 7. Tarefas por etapa (novas features)

### ETAPA 4 — Alunos e recepção

**Objetivo:** deixar a ficha do aluno completa e o atendimento da recepção mais rápido: histórico, documentos, importação, foto, lixeira, saúde e identificação por QR Code.

**Pré-requisitos:** Parte 1 concluída (em especial L01, L06 e L12).

#### 4.1 Ficha completa do aluno (P1)
- [x] **4.1.1** Página dedicada do aluno, aberta ao clicar no nome na lista, com: dados pessoais, turmas, frequência (total de treinos e últimos treinos), faixa e grau atuais, histórico de graduações, anotações e linha do tempo.
- [x] **4.1.2** Ações rápidas na ficha: editar, registrar presença, promover faixa/grau e arquivar.
- [x] **4.1.3** Indicadores de frequência (ex.: treinos nos últimos 30 dias e sequência atual) e alerta de atestado vencido.
- [x] **4.1.4** Botão de voltar para a lista mantendo os filtros usados. *(Filtros e página ficam guardados na sessão do navegador e são restaurados ao voltar.)*

**Critérios de aceite:** a ficha mostra os dados reais do aluno; as ações funcionam sem sair da página; a lista continua com busca e filtros.

#### 4.2 Lixeira de alunos (P1)
- [x] **4.2.1** Aba "Arquivados" na tela de Alunos, listando quem foi arquivado, com data do arquivamento e busca.
- [x] **4.2.2** Botão "Restaurar" que devolve o aluno à lista de ativos, preservando presenças, graduações e turmas.
- [x] **4.2.3** Registro de quem arquivou e quem restaurou na trilha de auditoria.

**Critérios de aceite:** aluno arquivado aparece na lixeira e some da lista principal; restaurar devolve o aluno com todo o histórico; ações registradas na auditoria.

#### 4.3 Importação de alunos por planilha (P1)
- [x] **4.3.1** Tela de importação com modelo de planilha para baixar (colunas: nome, apelido, CPF, nascimento, telefone, e-mail, faixa, grau, turma, data de matrícula).
- [x] **4.3.2** Leitura do arquivo com pré-visualização: linhas válidas, linhas com erro e motivo do erro (CPF inválido, telefone inválido, campo obrigatório vazio).
- [x] **4.3.3** Confirmação da importação em lote, com opção de ignorar duplicados por CPF e relatório final (importados, ignorados, com erro).
- [x] **4.3.4** Registro da importação na auditoria.

**Critérios de aceite:** importar um arquivo de exemplo cria os alunos corretamente; linhas inválidas são apontadas antes de confirmar; duplicados não são criados duas vezes.

#### 4.4 Foto do aluno guardada no próprio sistema (P1)
- [x] **4.4.1** Guardar a foto do aluno como arquivo no próprio servidor (sem depender de nuvem), com endereço próprio para exibição.
- [x] **4.4.2** Redimensionar e comprimir a imagem no envio, aceitando apenas imagens e limitando o tamanho. *(Redução para até 640 px e JPEG no navegador; limite de 5 MB e tipos de imagem no servidor.)*
- [x] **4.4.3** Migrar as fotos que hoje estão guardadas dentro do cadastro para o novo formato, mantendo compatibilidade durante a transição. *(Script `backend/prisma/migrate-athlete-photos.ts`; executado: 1 foto migrada, 0 ignoradas.)*
- [x] **4.4.4** Exibir a foto na lista, na ficha, no cartão e no check-in.

**Critérios de aceite:** foto enviada aparece em todas as telas; arquivos inválidos ou grandes demais são recusados com mensagem clara; o cadastro do aluno fica mais leve.

#### 4.5 Documentos e atestado médico com validade e alerta (P1)
- [x] **4.5.1** Anexar documentos ao aluno (atestado médico, termo de imagem, ficha de inscrição), com tipo, data de emissão e validade.
- [x] **4.5.2** Alerta visual de atestado vencido ou perto de vencer na lista, na ficha e no check-in.
- [x] **4.5.3** Histórico de documentos anexados, com opção de baixar e remover (com registro na auditoria).

**Critérios de aceite:** é possível anexar e baixar documentos; atestado vencido gera alerta; remoção fica registrada na auditoria.

#### 4.6 Plano de saúde e lesões com alerta no check-in (P2)
- [x] **4.6.1** Campos de restrições de saúde, lesões e observações médicas no cadastro do aluno.
- [x] **4.6.2** Aviso visual no check-in e na ficha quando o aluno tem restrição registrada.
- [x] **4.6.3** Permissão para que apenas gestores e administradores vejam essas observações. *(As observações de saúde voltam vazias para o papel Usuário.)*

**Critérios de aceite:** restrição cadastrada aparece no check-in; quem não tem permissão não vê o conteúdo.

#### 4.7 Duplicidade e mesclagem de alunos (P2)
- [x] **4.7.1** Verificação de alunos parecidos por CPF, e-mail ou telefone, com tela de revisão.
- [x] **4.7.2** Ação de mesclar dois cadastros: escolher o cadastro principal e unir presenças, graduações, turmas e documentos.
- [x] **4.7.3** Registro da mesclagem na auditoria e remoção do cadastro secundário.

**Critérios de aceite:** duplicados são encontrados; a mesclagem preserva todo o histórico no cadastro principal; a ação fica registrada.

#### 4.8 Cartão do aluno com QR Code (P2)
- [x] **4.8.1** Gerar um cartão do aluno com nome, turma, faixa, grau e QR Code de identificação.
- [x] **4.8.2** Impressão do cartão em tamanho de crachá e opção de baixar em PDF. *(Impressão em 85,6 × 54 mm; o PDF sai pela janela de impressão do navegador.)*
- [x] **4.8.3** O QR Code do cartão é o mesmo usado no check-in por QR Code (item 5.3). *(O cartão grava o código `athlete:<id>`; a leitura no check-in foi entregue no item 5.3 em 29/12/2026.)*

**Verificação da Etapa 4 (28/12/2026):** `tsc --noEmit` sem erros no backend e no frontend; `npm test` no backend 50/50; `npm run build` do frontend concluído; roteiro de API executado contra o servidor local (foto, documento, atestado vencido, lixeira, importação, duplicados, mesclagem e aviso de saúde no check-in) e telas conferidas no navegador (ficha, cartão com QR, importação, ações rápidas da ficha).

**Critérios de aceite:** cartão gerado com os dados corretos; QR Code lido pelo check-in identifica o aluno.

### ETAPA 5 — Turmas, presença e graduação

**Objetivo:** deixar a rotina do tatame mais fiel à realidade: dias da turma, grade semanal, check-in rápido, ocupação, regras de graduação por faixa e idade, mural e certificado.

**Pré-requisitos:** Etapa 4 concluída (ficha, foto e cartão do aluno).

#### 5.1 Dias da turma estruturados e bloqueio de check-in em dia errado (P1) ✅
- [x] **5.1.1** Trocar o texto livre de dias da semana por seleção de dias (segunda a domingo), mantendo a leitura dos dados antigos.
- [x] **5.1.2** Impedir o check-in em dia em que a turma não acontece, com aviso claro e opção de registrar mesmo assim para gestores.
- [x] **5.1.3** Ajustar a criação e edição de turmas para o novo formato.

**Critérios de aceite:** turma cadastrada com dias corretos; check-in em dia errado é bloqueado para usuários comuns; turmas antigas continuam funcionando.

#### 5.2 Grade semanal visual (P1) ✅
- [x] **5.2.1** Calendário da semana com as turmas posicionadas por dia e horário, mostrando professor e alunos vinculados.
- [x] **5.2.2** Destaque de conflitos de horário (mesmo professor ou mesmo espaço em duas turmas ao mesmo tempo).
- [x] **5.2.3** Filtro por unidade e por professor.

**Critérios de aceite:** a grade reflete as turmas cadastradas; conflitos aparecem destacados; filtros funcionam.

#### 5.3 Check-in por QR Code e modo quiosque (P1) ✅
- [x] **5.3.1** Tela de quiosque para tablet na recepção: o aluno aponta o cartão/QR Code e a presença é registrada na turma do dia.
- [x] **5.3.2** Validação: aluno vinculado à turma, dia correto, presença não duplicada no mesmo dia.
- [x] **5.3.3** Feedback visual e sonoro de sucesso e de erro, e modo de tela cheia.
- [x] **5.3.4** Opção de desfazer o último check-in na própria tela de quiosque.

**Critérios de aceite:** ler o QR Code registra a presença correta; aluno de outra turma ou dia é recusado com aviso; não duplica presença.

#### 5.4 Capacidade da turma e lista de espera (P2) ✅
- [x] **5.4.1** Campo de vagas por turma (opcional) e indicador de ocupação no card da turma.
- [x] **5.4.2** Lista de espera quando a turma está cheia, com posição e aviso quando abre vaga.
- [x] **5.4.3** Bloqueio de novo vínculo acima da capacidade, com opção de entrar na lista de espera.

**Critérios de aceite:** turma cheia não aceita novo aluno sem entrar na espera; vaga liberada avisa o próximo da fila.

#### 5.5 Aulas experimentais (P2) ✅
- [x] **5.5.1** Cadastro de interessados (nome, telefone, origem do contato, turma e data da aula experimental).
- [x] **5.5.2** Situação do interessado: agendado, compareceu, matriculado, desistiu.
- [x] **5.5.3** Conversão do interessado em aluno com um clique, aproveitando os dados já preenchidos.

**Critérios de aceite:** interessado percorre o fluxo até virar aluno; origem do contato fica registrada.

#### 5.6 Presença por aluno: calendário e sequência de treinos (P2) ✅
- [x] **5.6.1** Calendário de treinos do aluno (dias treinados no mês) na ficha.
- [x] **5.6.2** Sequência atual de dias/semanas treinando e recorde pessoal.
- [x] **5.6.3** Resumo de frequência por turma.

**Critérios de aceite:** calendário e sequência batem com as presenças registradas.

#### 5.7 Relatório de ocupação (P2) ✅
- [x] **5.7.1** Taxa de ocupação por turma, horário e professor (alunos vinculados e presença média).
- [x] **5.7.2** Lista de horários ociosos e horários mais cheios.
- [x] **5.7.3** Exportação em planilha.

**Critérios de aceite:** números conferem com as turmas e presenças; exportação respeita o período escolhido.

#### 5.8 Ponto do instrutor (P3)
- [ ] **5.8.1** Registro de aulas dadas por instrutor (a partir das turmas e presenças).
- [ ] **5.8.2** Relatório mensal de horas/aulas por instrutor, com exportação.

**Critérios de aceite:** relatório mensal confere com as turmas realizadas.

#### 5.9 Regras de graduação por faixa e idade (P1) ✅
- [x] **5.9.1** Metas de aulas por faixa e por faixa etária (infantil e adulto), em vez de uma meta única por unidade.
- [x] **5.9.2** Faixas infantis (cinza, amarela, laranja e verde) com critérios próprios.
- [x] **5.9.3** Tela de configuração das regras por unidade.

**Critérios de aceite:** elegibilidade usa a regra da faixa/idade do aluno; unidade consegue configurar as metas.

#### 5.10 Critérios além da frequência (P1) ✅
- [x] **5.10.1** Tempo mínimo na faixa (em meses) como critério de elegibilidade.
- [x] **5.10.2** Registro de avaliação técnica, comportamento e resultados em competição no cadastro do aluno.
- [x] **5.10.3** Tela de elegibilidade mostrando cada critério atendido ou pendente, com o motivo.

**Critérios de aceite:** aluno só aparece como elegível quando cumpre todos os critérios ativos; a tela explica o que falta.

#### 5.11 Histórico de graduação com responsável vinculado (P2) ✅
- [x] **5.11.1** Guardar quem promoveu (usuário do sistema) além do nome em texto.
- [x] **5.11.2** Exibir responsável, data e observação no histórico de graduação.

**Critérios de aceite:** cada promoção mostra o responsável vinculado ao usuário.

#### 5.12 Mural de graduação (P2)
- [ ] **5.12.1** Tela de cerimônia com os próximos elegíveis e o histórico do mês.
- [ ] **5.12.2** Modo de exibição em tela cheia para o dia da cerimônia.

**Critérios de aceite:** mural lista os elegíveis reais e as promoções do mês.

#### 5.13 Certificado de graduação em PDF (P2)
- [ ] **5.13.1** Gerar certificado de graduação com nome do aluno, nova faixa/grau, data, responsável e marca da unidade.
- [ ] **5.13.2** Opção de baixar e imprimir.

**Critérios de aceite:** certificado gerado com os dados corretos e a marca da unidade.

#### 5.14 Simulador de progressão (P2)
- [ ] **5.14.1** Simulação "se o aluno treinar X vezes por semana, chega ao próximo grau em ..." na ficha e na tela de graduação.
- [ ] **5.14.2** Considerar a meta da faixa/idade e a frequência recente do aluno.

**Critérios de aceite:** simulação usa os dados reais e mostra a data estimada.

### ETAPA 6 — Financeiro, comunicação e engajamento

**Objetivo:** organizar mensalidades, avisos e relacionamento com o aluno — sem depender de meio de pagamento ou WhatsApp oficial nesta etapa.

**Pré-requisitos:** Etapa 4 concluída (ficha e foto do aluno); configuração de e-mail para os itens 6.7 e 6.8.

#### 6.1 Planos e mensalidades (P1)
- [ ] **6.1.1** Cadastro de planos (mensal, trimestral, anual) com valor e descrição.
- [ ] **6.1.2** Matrícula do aluno em um plano, com dia de vencimento e histórico de mensalidades.
- [ ] **6.1.3** Marcar mensalidade como paga, em aberto ou atrasada, com data e forma de pagamento.
- [ ] **6.1.4** Tela de mensalidades com filtros por situação, plano e mês.

**Critérios de aceite:** aluno vinculado a um plano gera as mensalidades; baixa de pagamento atualiza a situação; filtros funcionam.

#### 6.2 Inadimplência (P2)
- [ ] **6.2.1** Painel de atrasos com dias em aberto e valor.
- [ ] **6.2.2** Régua de cobrança com modelos de mensagem pronta (para copiar e enviar).
- [ ] **6.2.3** Opção de bloquear o check-in de aluno inadimplente (desligada por padrão).

**Critérios de aceite:** painel lista os atrasos reais; bloqueio opcional respeita a configuração da unidade.

#### 6.3 Contratos e termos (P2)
- [ ] **6.3.1** Modelo de contrato de matrícula com os dados do aluno, plano, vigência e assinatura.
- [ ] **6.3.2** Controle de vigência e aviso de contrato perto de vencer.
- [ ] **6.3.3** Geração do contrato em PDF com a marca da unidade.

**Critérios de aceite:** contrato gerado com os dados corretos; vencimento gera aviso.

#### 6.4 Despesas e fluxo de caixa (P3)
- [ ] **6.4.1** Lançamento de despesas por categoria e unidade.
- [ ] **6.4.2** Resumo mensal de entradas, saídas e saldo por unidade.

**Critérios de aceite:** resumo confere com os lançamentos e mensalidades pagas.

#### 6.5 Recibos (P3)
- [ ] **6.5.1** Emissão de recibo em PDF para mensalidade paga, com marca da unidade.
- [ ] **6.5.2** Histórico de recibos por aluno.

**Critérios de aceite:** recibo gerado com valor, data e dados corretos.

#### 6.6 Notificações internas (P1)
- [ ] **6.6.1** Central de avisos para a equipe: aluno sem atestado, turma sem professor, aluno sumido, mensalidade atrasada.
- [ ] **6.6.2** Marcar aviso como lido e filtrar por tipo.

**Critérios de aceite:** avisos aparecem conforme a situação real dos dados; é possível marcar como lido.

#### 6.7 E-mail transacional (P1)
- [ ] **6.7.1** Modelos de e-mail: boas-vindas ao aluno, aviso de graduação, lembrete de mensalidade e recuperação de senha (já existe).
- [ ] **6.7.2** Envio pelo servidor de e-mail configurado; sem configuração, o envio fica registrado no histórico (como já acontece hoje).
- [ ] **6.7.3** Histórico de e-mails enviados por aluno.

**Critérios de aceite:** e-mails são enviados quando há configuração; sem configuração, o sistema continua funcionando e registra o envio.

#### 6.8 Resumo semanal por e-mail (P2)
- [ ] **6.8.1** Resumo semanal para gestores: novos alunos, frequência da semana, graduações, atrasos e avisos.
- [ ] **6.8.2** Envio automático semanal e opção de enviar na hora.

**Critérios de aceite:** resumo chega com os números da semana; envio manual funciona.

#### 6.9 WhatsApp com mensagem pronta (P1)
- [ ] **6.9.1** Botões que abrem a conversa do WhatsApp com uma mensagem pronta (lembrete de aula, aviso de graduação, aniversário, cobrança).
- [ ] **6.9.2** Modelos de mensagem editáveis pela unidade, com o nome do aluno preenchido automaticamente.
- [ ] **6.9.3** Registro de quando a mensagem foi aberta/enviada.

**Critérios de aceite:** botão abre o WhatsApp com a mensagem correta; modelos podem ser editados.

#### 6.10 Mural e feed da academia (P2)
- [ ] **6.10.1** Publicações da academia: fotos, resultados de campeonatos, avisos e conquistas.
- [ ] **6.10.2** Exibição no painel e, opcionalmente, no portal do aluno.

**Critérios de aceite:** publicações aparecem em ordem e podem ser editadas/removidas por gestores.

#### 6.11 Gamificação (P2)
- [ ] **6.11.1** Selos e sequência de treinos para os alunos.
- [ ] **6.11.2** Ranking opcional por frequência, que a unidade pode ligar ou desligar.

**Critérios de aceite:** selos e sequência calculados a partir das presenças; ranking respeita a configuração.

#### 6.12 Convites e indicação (P3)
- [ ] **6.12.1** Link de indicação por aluno e registro de quem indicou.
- [ ] **6.12.2** Acompanhamento de indicações que viraram matrícula.

**Critérios de aceite:** indicação registrada e convertida aparece no relatório.

#### 6.13 Portal do aluno (P2)
- [ ] **6.13.1** Acesso próprio do aluno (login simples) para ver frequência, graduação, próximas aulas e avisos.
- [ ] **6.13.2** Visão somente leitura dos próprios dados, sem acesso ao painel administrativo.

**Critérios de aceite:** aluno vê apenas os próprios dados; não acessa telas administrativas.

### ETAPA 7 — Relatórios, inteligência e expansão

**Objetivo:** transformar os dados em decisão (gráficos, retenção, comparativo entre unidades, metas) e fechar a experiência (acessibilidade, tema escuro e verificação em duas etapas).

**Pré-requisitos:** Etapas 4 a 6 concluídas; Parte 1 concluída (L11, L14, L15).

#### 7.1 Painel analítico com gráficos (P1)
- [ ] **7.1.1** Gráficos de evolução de matrículas, frequência por semana, distribuição por faixa e retenção.
- [ ] **7.1.2** Filtro por período e unidade.
- [ ] **7.1.3** Complementa L15.4 da Parte 1.

**Critérios de aceite:** gráficos alimentados por dados reais e filtros funcionando.

#### 7.2 Relatórios em PDF (P1)
- [ ] **7.2.1** Relatórios em PDF de alunos, presença, graduação e financeiro, com a marca da unidade.
- [ ] **7.2.2** Complementa L15.2 da Parte 1.

**Critérios de aceite:** PDFs conferem com os filtros da tela e trazem a marca da unidade.

#### 7.3 Retenção e evasão (P1)
- [ ] **7.3.1** Taxa de retenção por período, tempo médio de vida do aluno e motivo de saída (campo novo no arquivamento).
- [ ] **7.3.2** Lista de alunos com risco de evasão (sem treinar há X dias).

**Critérios de aceite:** indicadores calculados a partir dos dados reais; motivo de saída registrado no arquivamento.

#### 7.4 Comparativo entre unidades (P2)
- [ ] **7.4.1** Visão consolidada para super administrador: alunos, frequência, graduações e financeiro por unidade.

**Critérios de aceite:** comparativo mostra todas as unidades com dados separados corretamente.

#### 7.5 Metas e alertas (P2)
- [ ] **7.5.1** Metas de captação e retenção por unidade.
- [ ] **7.5.2** Alertas quando um indicador piora em relação ao período anterior.

**Critérios de aceite:** metas configuráveis e alertas disparados quando o indicador piora.

#### 7.6 Acessibilidade e idioma (P2)
- [ ] **7.6.1** Navegação por teclado, contraste e textos alternativos nas imagens.
- [ ] **7.6.2** Centralizar os textos da interface para facilitar a tradução.

**Critérios de aceite:** fluxos principais navegáveis só com teclado; contraste adequado nas telas.

#### 7.7 Tema escuro (P2)
- [ ] **7.7.1** Alternância entre tema claro e escuro, aproveitando as variáveis de cor já existentes.

**Critérios de aceite:** tema escuro legível em todas as telas e preferência salva.

#### 7.8 Verificação em duas etapas (P1)
- [ ] **7.8.1** Código de verificação no celular para administradores e gestores (opcional por usuário).
- [ ] **7.8.2** Códigos de recuperação para não perder o acesso.

**Critérios de aceite:** login com código funciona; recuperação de acesso funciona.

## 8. Ordem de execução e dependências (novas features)

1. **Etapa 4** — base da experiência do aluno (ficha, lixeira, importação, foto, documentos). *Primeiro, porque a ficha e a foto são usadas nas etapas seguintes.*
2. **Etapa 5** — turmas, presença e graduação (depende do cartão do aluno para o check-in por QR Code).
3. **Etapa 6** — financeiro, comunicação e engajamento (depende da ficha do aluno e da configuração de e-mail).
4. **Etapa 7** — relatórios, inteligência e expansão (depende das etapas anteriores e dos itens L11, L14 e L15 da Parte 1).

## 9. Visão geral do cronograma (novas features)

| Etapa | Foco | Tarefas | Esforço estimado | Situação |
|---|---|---|---|---|
| **4** | Alunos e recepção | 4.1 a 4.8 | 6–9 dias | ✅ Concluída em 28/12/2026 |
| **5** | Turmas, presença e graduação | 5.1 a 5.14 | 8–12 dias | 🟡 Em andamento — 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10 e 5.11 concluídos em 29/12/2026 |
| **6** | Financeiro, comunicação e engajamento | 6.1 a 6.13 | 8–12 dias | ⬜ Não iniciada |
| **7** | Relatórios, inteligência e expansão | 7.1 a 7.8 | 6–9 dias | ⬜ Não iniciada |

**Total estimado (novas features):** 28–42 dias de desenvolvimento.

---

## 10. Registro de entregas — 28/12/2026

### 10.1 Etapa 4 — Alunos e recepção ✅

- Itens 4.1 a 4.8 implementados no backend e no frontend (ver seção 7).
- Banco: novos campos de saúde e motivo de saída no aluno, tabela de documentos do aluno e relação com turmas; migration `20261228010000_athlete_documents_and_health` aplicada.
- Arquivos novos principais: `backend/src/utils/uploads.ts`, `backend/src/modules/athletes/athletes.import.ts`, `backend/prisma/migrate-athlete-photos.ts`, `frontend/src/pages/AthleteDetail.tsx`, `frontend/src/components/athletes/ImportAthletesModal.tsx`, `frontend/src/components/athletes/AthleteCardModal.tsx`.
- Ações rápidas na ficha: registrar presença, graduar, arquivar (com motivo) e editar.
- Filtros, busca e página da lista de alunos guardados na sessão do navegador e restaurados ao voltar da ficha.
- Observações de saúde voltam vazias para o papel Usuário (só admin e gestor veem).
- Foto do aluno guardada como arquivo em `backend/uploads/` e servida em `/uploads/`; foto antiga migrada (1 migrada, 0 ignoradas).
- `backend/uploads/` incluído no `.gitignore`.
- Verificação: `tsc --noEmit` sem erros (backend e frontend); `npm test` 50/50; `npm run build` do frontend concluído; roteiro de API e telas conferidos no navegador.

### 10.2 Landing page — nome provisório "Cinturão" ✅

- Nome pesquisado e conferido por DNS: `cinturao.app`, `cinturao.com.br` e `cinturao.com` livres; nenhum sistema de gestão de academia com o nome encontrado na busca.
- Alternativas com `.app` livre: Rolamento, Tatameiro, Lutadoria, Kuroobi, Quimono (Rolamento e Tatameiro com `.com.br` em uso).
- `frontend/src/pages/Landing.tsx` reescrita para o tema de academia: preto e vermelho, marca com nó de faixa, textos de academia/tatame/faixa/graduação, prévia "Próximas graduações" com selo de faixa e graus, recursos atualizados com a Etapa 4, planos, dúvidas, "No radar" e rodapé com o nome novo.
- Nenhuma menção a KeyBJJ na landing. O restante do sistema (login, título da aba fora da landing, e-mails do seed) continua com KeyBJJ até aprovação do nome.
- Pendente: consulta ao INPI (registro de marca) antes de registrar o domínio.

### 10.3 Avaliação de mercado (Brasil) ✅

- Documento criado: `AVALIACAO-MERCADO-BRASIL.md` (tamanho do mercado, concorrentes e preços, conta por número de academias pagantes, riscos, teste de 90 dias e fontes).
- Conclusão registrada: vale como micro-negócio de nicho (100 academias pagantes ≈ R$ 10 mil/mês), não como aposta de crescimento rápido; decisão recomendada com base em venda após a Etapa 6.

### 10.4 Git e deploy ✅

- Repositório local criado na branch `main`; identidade local `cleberssdevops-santos <cleberssdevops-santos@users.noreply.github.com>`.
- Remote `origin`: `https://github.com/cleberssdevops-santos/cinturao_gestao_de_academia.git` (sem token na URL).
- Credencial local via helper `.git/git-credential-env.sh` (não versionado), que lê `GIT_USER` e `GIT_API_KEY` do `.env` em memória; helpers globais desativados apenas neste repositório.
- `.env.example` ganhou a seção `GIT_USER`, `GIT_REPOSITORY` e `GIT_API_KEY` com valores de exemplo.
- Varredura dos 121 arquivos versionados contra os valores reais do `.env`: nenhuma ocorrência de segredo.
- Commit inicial `5a6eaeb` publicado em `origin/main` (repositório público, branch padrão `main`).
- Para os próximos envios basta `git push`.

### 10.5 Pendências e observações

- Etapa 5 em andamento (5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10 e 5.11 concluídos em 29/12/2026 — ver seções 11 e 12); etapas 6 e 7 não iniciadas.
- L09 (logo da unidade fora do base64) segue parcial: falta L09.3 e L09.5.
- 5 avisos de vulnerabilidade do npm já existentes antes da Etapa 4 (não corrigidos).
- Servidores de desenvolvimento em background: backend na porta 3334 e frontend na 5174.

> **Regra de avanço:** cada etapa só é considerada concluída quando todos os critérios de aceite forem atendidos e o build/testes estiverem verdes. Itens que dependem de serviço externo (seção 5.2) só entram quando houver contratação/configuração definida.


---

## 11. Registro de entregas — 29/12/2026

### 11.1 Etapa 5 — itens 5.1, 5.2, 5.3, 5.9 e 5.10 ✅

Plano dos 5 pontos registrado em `PLANO-EXECUCAO-5-PRIMEIROS.md` antes da execução.

**Banco (uma migration):** `20261229000000_class_weekdays_room_and_graduation_rules`
- `class_groups`: `week_days` (lista de dias, 0=Dom … 6=Sáb) e `room` (espaço/tatame); backfill de `week_days` a partir do texto antigo (`Seg, Qua, Sex` → `[1,3,5]`).
- `graduation_rules`: regra por unidade + faixa + faixa etária (`CHILD`/`ADULT`) com meta de aulas, tempo mínimo na faixa, notas mínimas técnica e de comportamento e exigência de competição.
- `athletes`: `technical_evaluation`, `behavior_evaluation`, `competition_results`.

**5.1 Dias da turma estruturados e bloqueio de check-in em dia errado**
- `backend/src/utils/weekdays.ts`: leitura do texto legado, normalização, formatação, dia da semana de uma data e sobreposição de horários.
- API de turmas aceita `weekDays` (lista) e continua aceitando `daysOfWeek` em texto; resposta devolve `weekDays`, rótulo `daysOfWeek` e `room`.
- Check-in (`POST /api/attendance/check-in`): bloqueia com 400 e código `CLASS_DAY_MISMATCH` quando a data não é dia da turma; `force: true` registra mesmo assim e grava `forced` na auditoria.
- Frontend: `Classes.tsx` com seleção de dias (Seg a Dom) e campo "Espaço/Tatame"; `CheckIn.tsx` com aviso de dia errado e confirmação "Registrar mesmo assim" para gestores.

**5.2 Grade semanal visual**
- Nova tela `/schedule` (`frontend/src/pages/Schedule.tsx`) no menu principal: grade de segunda a domingo com eixo de horas, cards posicionados por horário (nome, professor, espaço, alunos), clique abre os alunos da turma.
- Conflitos destacados em vermelho (mesmo professor ou mesmo espaço em horários sobrepostos), com contagem no topo.
- Filtros por professor, por unidade (troca de unidade quando o usuário tem mais de uma) e opção de mostrar turmas inativas; lista por dia em telas pequenas.

**5.3 Check-in por QR Code e modo quiosque**
- Novo endpoint `POST /api/attendance/qr-check-in` (`code` do cartão, `classGroupId` opcional, `date` opcional, `force` opcional): valida código, aluno ativo da unidade, turma do dia (automático escolhe a turma do aluno que acontece hoje, mais próxima do horário), vínculo do aluno à turma, dia correto e presença não duplicada (409 `ALREADY_CHECKED_IN`). Devolve aluno, turma, presença e avisos de saúde; registra auditoria.
- Nova tela `/kiosk` (`frontend/src/pages/Kiosk.tsx`): leitura contínua de QR pela câmera (`html5-qrcode`), campo manual/leitor USB, seleção de turma (automático ou fixa), feedback em tela cheia com som (Web Audio), tela cheia, relógio e "Desfazer último check-in".
- Atalho "Modo quiosque" na tela de Check-in e item "Quiosque" no menu.
- `ApiError` do frontend passou a carregar o `code` do erro.

**5.9 Regras de graduação por faixa e idade**
- `graduations.service.ts`: faixa etária (infantil < 16 anos; adulto 16+ ou sem data de nascimento), 10 combinações configuráveis (5 infantis + 5 adultas), resolução da regra com fallback para a meta padrão da unidade.
- Rotas `GET /api/graduations/rules` e `PUT /api/graduations/rules` (com auditoria); `/eligible` e `/athletes/:id/history` usam a regra da faixa/idade.
- Frontend: botão "Regras" na tela de Graduações com modal de configuração das 10 combinações; candidato mostra a faixa etária e a meta da sua regra.

**5.10 Critérios além da frequência**
- Campos no aluno: `technicalEvaluation` (0–10), `behaviorEvaluation` (0–10) e `competitionResults` (texto), no cadastro/edição e na ficha.
- Elegibilidade devolve `criteria` (aulas, tempo mínimo na faixa, avaliação técnica, comportamento, competição) com situação, valor atual, meta e motivo de pendência; `isEligible` só é verdadeiro quando todos os critérios ativos são atendidos.
- Frontend: chips de critérios e motivo do que falta na lista de Graduações e no histórico; campos de avaliação no modal do aluno e seção "Avaliação & Competição" na ficha.

**Verificação executada**
- `tsc --noEmit` sem erros no backend e no frontend.
- `npm test` no backend: 66/66 (novos testes de dias da semana, leitura do QR, faixa etária, regras e critérios de graduação).
- `npm run build` do frontend concluído.
- Migration aplicada no banco local com backfill conferido (turmas antigas: `Seg, Qua, Sex` → `[1,3,5]`; `Ter, Qui` → `[2,4]`).
- Roteiro de API contra o servidor local: 18/18 verificações (turma com dias/espaço, check-in bloqueado e forçado, QR inválido/dia errado/sucesso/duplicado/automático, regras de graduação, critérios, avaliações e limpeza dos dados de teste).
- Não houve verificação visual no navegador (câmera do quiosque e grade semanal) — conferir na interface.

### 11.2 Próximos itens (Etapa 5)

> Atualizado em 29/12/2026 após a entrega da seção 12: 5.4, 5.5, 5.6, 5.7 e 5.11 concluídos. Restam os itens abaixo.

| Ordem | Item | Feature | Prioridade |
|---|---|---|---|
| 1 | 5.12 | Mural de graduação | P2 |
| 2 | 5.13 | Certificado de graduação em PDF | P2 |
| 3 | 5.14 | Simulador de progressão | P2 |
| 4 | 5.8 | Ponto do instrutor | P3 |

Depois da Etapa 5: Etapa 6 (financeiro, comunicação e engajamento) e Etapa 7 (relatórios, inteligência e expansão).


---

## 12. Registro de entregas — 29/12/2026 (2ª rodada)

### 12.1 Etapa 5 — itens 5.4, 5.5, 5.6, 5.7 e 5.11 ✅

Plano dos 5 pontos registrado em `PLANO-EXECUCAO-5-PROXIMOS.md` antes da execução.

**Banco (uma migration):** `20261229010000_capacity_waitlist_trials_and_promoter`
- `class_groups`: `capacity` (vagas opcionais).
- `class_waitlist`: fila de espera por turma (única por aluno + turma, com `notified_at`).
- `trial_classes`: interessados em aula experimental (nome, telefone, e-mail, origem, turma, data, situação, aluno convertido).
- `belt_history`: `promoted_by_id` (FK para `users`, `onDelete: SetNull`) + backfill pelo nome do usuário na mesma unidade.

**5.4 Capacidade da turma e lista de espera**
- API de turmas: `capacity` na criação/edição; resposta devolve `capacity`, `waitlistCount` e `waitlistNotifiedCount`.
- `POST /api/classes/:id/athletes`: bloqueia com `409 CLASS_FULL` acima da capacidade; com `waitlist: true` coloca na lista de espera.
- Rotas `GET /api/classes/:id/waitlist` (com posição), `POST /api/classes/:id/waitlist` e `DELETE /api/classes/:id/waitlist/:athleteId`.
- Aviso de vaga: ao desvincular um aluno (ou aumentar a capacidade) com fila e vaga livre, o próximo é marcado como avisado e a resposta devolve `waitlistNotified`.
- Frontend: campo "Vagas" no modal de turma; card com barra de ocupação, "Turma cheia" e contagem da lista de espera; `ClassStudentsModal` com ocupação no cabeçalho, seção da lista de espera (posição, selo "Avisado", remover) e oferta "Entrar na lista de espera" quando a turma está cheia.

**5.5 Aulas experimentais**
- Novo módulo `backend/src/modules/trials/trials.routes.ts` (`/api/trials`): listar com filtro de situação e período + resumo, criar, editar, remover e `POST /api/trials/:id/convert`.
- Conversão cria o aluno com nome, telefone, e-mail e observações (data da aula, origem e notas), vincula à turma se houver vaga (senão avisa que a turma está cheia), marca o interessado como matriculado e guarda o aluno convertido.
- Frontend: nova tela `/trials` ("Aulas experimentais") no menu, com resumo por situação, busca, filtro, cadastro/edição, ações de situação (compareceu/desistiu) e "Converter em aluno" (abre a ficha do aluno criado).

**5.6 Presença por aluno: calendário e sequência de treinos**
- `GET /api/athletes/:id/overview` devolve `attendanceDays` (dias distintos treinados, em ordem crescente), `stats.bestStreak` (recorde pessoal) e `attendanceByClass` (total por turma).
- Utilitário `backend/src/utils/streak.ts` (`computeStreaks`) com a regra de folga de até 4 dias entre treinos e recência de 7 dias para a sequência atual.
- Frontend: componente `AttendanceCalendar` (calendário mensal com navegação e dias treinados destacados), card "Recorde de sequência" e seção "Frequência" na ficha do atleta com o resumo por turma.

**5.7 Relatório de ocupação**
- Novo módulo `backend/src/modules/reports/` (`/api/reports`): `GET /api/reports/occupancy?from=&to=` (por turma: alunos/vagas, aulas no período, presenças, média por aula, taxa de ocupação e de vínculos; totais; horários mais cheios e mais ociosos) e `GET /api/reports/occupancy/export?from=&to=` (CSV).
- Serviço `reports.service.ts` com `countSessionsInPeriod` e `buildOccupancyReport` (testáveis).
- Frontend: nova tela `/reports` ("Relatórios") no menu, com filtro de período, cards de resumo, rankings de horários mais cheios/ociosos, tabela por turma e exportação CSV.

**5.11 Histórico de graduação com responsável vinculado**
- A promoção grava `promotedById` (usuário logado) além do nome em texto; histórico da ficha e de graduações devolve `promotedByUser: { id, name }`.
- Frontend: ficha do atleta e modal de histórico em Graduações mostram o responsável com o selo "usuário vinculado" quando há correspondência.

**Verificação executada**
- `tsc --noEmit` sem erros no backend e no frontend.
- `npm test` no backend: 75/75 (novos testes de ocupação, sequência/recorde).
- `npm run build` do frontend concluído.
- Migration aplicada no banco local.
- Roteiro de API contra o servidor local: 28/28 verificações (capacidade, bloqueio `CLASS_FULL`, lista de espera com posição, aviso ao abrir vaga, experimentais criar/editar/converter/duplicidade, ficha com calendário/recorde/por turma, relatório de ocupação + CSV + período inválido, promoção com responsável vinculado) e limpeza dos dados de teste.
- Não houve verificação visual no navegador (novas telas `/trials`, `/reports`, calendário na ficha e modal de turma) — conferir na interface.

### 12.2 Próximos itens (Etapa 5)

| Ordem | Item | Feature | Prioridade |
|---|---|---|---|
| 1 | 5.12 | Mural de graduação | P2 |
| 2 | 5.13 | Certificado de graduação em PDF | P2 |
| 3 | 5.14 | Simulador de progressão | P2 |
| 4 | 5.8 | Ponto do instrutor | P3 |

Depois da Etapa 5: Etapa 6 (financeiro, comunicação e engajamento) e Etapa 7 (relatórios, inteligência e expansão).
