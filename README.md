# OpenCode Lab

**Modelo utilizado:** NVIDIA Nemotron 3 Ultra

**Objetivo:** ambiente de experimentação de desenvolvimento full-stack.

---

## 🏗️ Arquitetura

```
├── backend/                 # Fastify + TypeScript + Prisma
│   ├── src/
│   │   ├── config/         # Configuração de ambiente (Zod)
│   │   ├── middleware/     # Middlewares customizados
│   │   ├── modules/        # Módulos da aplicação (auth)
│   │   ├── plugins/        # Plugins Fastify (cors, jwt, cookie, swagger)
│   │   ├── utils/          # Utilitários (prisma, auth, schemas)
│   │   └── server.ts       # Entry point
│   ├── prisma/
│   │   ├── schema.prisma   # Schema Multi-Tenant + RBAC
│   │   └── seed.ts         # Seed inicial
│   ├── .env                # Variáveis de ambiente (não versionado)
│   └── package.json
├── frontend/               # React 18 + Vite + Tailwind + shadcn/ui
│   ├── src/
│   │   ├── components/     # Componentes UI (shadcn/ui) + Layout
│   │   ├── context/        # React Context (Auth)
│   │   ├── hooks/          # Custom hooks
│   │   ├── pages/          # Páginas (Login, Dashboard)
│   │   ├── types/          # TypeScript types
│   │   ├── utils/          # Utilitários (api, cn)
│   │   ├── styles/         # Estilos globais (Tailwind)
│   │   ├── App.tsx         # Rotas + Providers
│   │   └── main.tsx        # Entry point
│   └── package.json
└── README.md
```

---

## 🛠️ Stack Tecnológica

### Backend
- **Node.js 20** + **TypeScript** + **Fastify** (alta performance)
- **Prisma ORM** - Schema, migrations e seed
- **Zod** - Validação rigorosa de payloads e env
- **JWT** (`@fastify/jwt`) + **Refresh Token** em HTTP-Only Cookie (`@fastify/cookie`)
- **Argon2** - Hash de senha seguro
- **Swagger/OpenAPI** - Documentação automática

### Frontend
- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** + **shadcn/ui** (componentes acessíveis)
- **Lucide React** - Iconografia
- **Sonner** - Notificações Toast
- **React Router DOM** - Roteamento + proteção de rotas
- **React Hook Form + Zod** - Formulários validados

### Infraestrutura
- **PostgreSQL** local (já configurado e rodando)
- **Node.js** nativo para desenvolvimento

---

## 📊 Modelo de Dados (Multi-Tenant + RBAC)

### Entidades
- **Tenants** - Organizações isoladas (`id`, `name`, `slug`, `isActive`) com identidade visual opcional (`brandLogoData`, `brandPrimaryColor`)
- **Users** - Usuários globais (`id`, `name`, `email`, `passwordHash`, `isActive`)
- **TenantUsers** - Vínculo N:N com **Role** enum:
  - `SUPER_ADMIN` - Acesso global + gestão de tenants
  - `TENANT_ADMIN` - Admin total dentro do tenant
  - `MANAGER` - Gerente operacional (cadastros/relatórios)
  - `USER` - Acesso padrão operacional/leitura

### Seed Inicial
| Tenant | Slug | Usuário | Roles |
|--------|------|---------|-------|
| Profº Key Pessoa — Matriz | `key-pessoa-matriz` | admin@keybjj.com.br | SUPER_ADMIN |
| KP Team — Unidade Filial | `key-pessoa-filial` | admin@keybjj.com.br | TENANT_ADMIN |

**Credenciais:** `admin@keybjj.com.br` / `Admin@123`

---

## 🚀 Como Executar (Comandos Simplificados)

### Pré-requisitos
- Node.js 20+
- PostgreSQL rodando localmente na porta 5432
- Banco `KeyBJJ_db` criado (já configurado no `.env` e `backend/.env`)

### Setup Inicial (uma única vez)
```bash
# 1. Instala todas as dependências (backend + frontend)
npm run install:all

# 2. Cria as tabelas no banco (push do schema Prisma)
npm run db:push

# 3. Popula o banco com admin, tenants e dados iniciais
npm run db:seed
```

### Desenvolvimento Diário
```bash
# Roda backend (porta 3334) + frontend (porta 5174) simultaneamente
npm run dev
```

### Acessar a Aplicação
- **Frontend:** http://localhost:5174
- **Backend API:** http://localhost:3334
- **Swagger Docs:** http://localhost:3334/docs
- **Health Check:** http://localhost:3334/health

> **Importante:** Para produção, gere secrets seguros:
> ```bash
> openssl rand -base64 32
> ```
> E atualize `JWT_SECRET`, `JWT_REFRESH_SECRET` e `COOKIE_SECRET` no `backend/.env`.

---

## 🔐 Autenticação e Fluxo

### Login
```bash
POST /auth/login
Content-Type: application/json
{ "email": "admin@keybjj.com.br", "password": "Admin@123" }

# Response: accessToken (JWT 15min) + refreshToken (HttpOnly Cookie 7d)
```

### Rotas Protegidas
- Header: `Authorization: Bearer <accessToken>`
- Cookie: `refreshToken` (automático)

### Refresh Token
```bash
POST /auth/refresh
Cookie: refreshToken=...
# Retorna novo accessToken + novo refreshToken (rotação)
```

### Trocar Tenant
```bash
POST /auth/switch-tenant
Authorization: Bearer <accessToken>
{ "tenantId": "<uuid-do-tenant>" }
# Retorna novo token com tenant/role atualizados
```

### Logout
```bash
POST /auth/logout
Authorization: Bearer <accessToken>
# Limpa cookie refreshToken
```

### Perfil + Tenants Disponíveis
```bash
GET /auth/me
Authorization: Bearer <accessToken>
# Retorna user, tenant atual, role, availableTenants[]
```

### Identidade Visual da Unidade

- A tela `/branding` permite que `SUPER_ADMIN` e `TENANT_ADMIN` configurem a marca da unidade ativa.
- São aceitas logos PNG, JPEG ou WebP de até 512 KB; a cor principal é sugerida automaticamente e pode ser ajustada.
- O menu lateral usa uma variação escura da cor principal por padrão, com opção de escolher outra cor; nome, slogan e apresentação também podem ser editados.
- A configuração é isolada por unidade. O campo opcional de unidade no login é uma lista de unidades ativas que carrega a marca antes da autenticação (`/login?tenant=<slug>`); sem seleção, mantém o tema padrão.
- API: `GET /api/tenants/branding` e `PUT /api/tenants/branding`, autenticadas e limitadas à unidade ativa. `GET /api/tenants/public-units` lista nome e slug das unidades ativas para o login, e `GET /api/tenants/public-branding/:slug` fornece apenas os dados públicos de marca necessários à tela de login.
- Após atualizar o schema Prisma, aplique os campos novos ao banco com `npm run db:push`.

---

## 🎨 UI/UX - Diretrizes Implementadas

- **Design:** Moderno, limpo, minimalista (Linear/Stripe/Vercel)
- **Tema:** Slate/Zinc neutro, modo claro/escuro via CSS variables
- **Tipografia:** Inter + Plus Jakarta Sans
- **Componentes:** shadcn/ui (Radix UI primitives)
- **Ícones:** Lucide React
- **Notificações:** Sonner (Toast) - **ZERO `alert()`/`confirm()` nativos**
- **Confirmações:** Modal customizado (`AlertDialog` shadcn/ui com backdrop blur)

### Telas
1. **`/login`** - Split-screen, validação Zod real-time, toggle senha, loading, Toast; usa a marca padrão antes da autenticação
2. **`/branding`** - Envio e pré-visualização da logo e personalização da cor da unidade ativa
3. **`/dashboard`** - Sidebar recolhível, Header com breadcrumb + seletor tenant + badge role + menu perfil com logout confirmado, Área principal com cards informativos e identidade visual da unidade

---

## 📝 Scripts Disponíveis

### Raiz (Projeto Completo)
```bash
npm run install:all   # Instala dependências do backend + frontend
npm run db:push       # Cria/atualiza tabelas no banco (prisma db push)
npm run db:seed       # Popula banco com seed (admin, tenants, etc.)
npm run dev           # Roda backend + frontend juntos (concurrently)
npm run dev:backend   # Apenas backend
npm run dev:frontend  # Apenas frontend
npm run build         # Build de produção (backend + frontend)
npm run start         # Inicia backend em produção
```

### Backend (`cd backend`)
```bash
npm run dev           # Dev com hot reload (tsx watch)
npm run build         # Compilar TypeScript
npm start             # Produção (node dist/server.js)
npm run prisma:generate
npm run prisma:push   # Push schema direto no banco (sem migration)
npm run prisma:migrate # Migration versionada
npm run prisma:seed   # Executa seed.ts
npm run prisma:studio # Abre Prisma Studio
```

### Frontend (`cd frontend`)
```bash
npm run dev           # Vite dev server
npm run build         # Build produção
npm run preview       # Preview build
npm run lint          # ESLint
```

---

## 📦 Estrutura de Pastas Detalhada

### Backend
```
backend/src/
├── config/env.ts           # Validação Zod das env vars
├── middleware/             # (futuro: rate limit, audit log)
├── modules/
│   └── auth/
│       └── auth.routes.ts  # Rotas /login, /me, /refresh, /switch-tenant, /logout
├── plugins/
│   ├── auth.ts             # JWT + decorators authenticate/verifyTenantAccess
│   ├── cookie.ts           # @fastify/cookie config
│   ├── cors.ts             # @fastify/cors config
│   └── swagger.ts          # OpenAPI + Swagger UI
├── utils/
│   ├── auth.ts             # hash/verify password, JWT payload types
│   ├── prisma.ts           # PrismaClient singleton
│   └── schemas.ts          # Zod schemas para validação
└── server.ts               # Fastify app + plugins + rotas
```

### Frontend
```
frontend/src/
├── components/
│   ├── ui/                 # shadcn/ui components (Button, Input, Card, etc.)
│   └── layout/
│       ├── Sidebar.tsx     # Navegação colapsável por roles
│       ├── Header.tsx      # Breadcrumb + Tenant Selector + User Menu
│       └── Layout.tsx      # Wrapper principal
├── context/
│   └── AuthContext.tsx     # Estado global auth + tenant + api calls
├── hooks/                  # (futuro: useAuth, useTenants, etc.)
├── pages/
│   ├── Login.tsx           # Tela de login split-screen
│   └── Dashboard.tsx       # Dashboard shell com cards informativos
├── types/index.ts          # Types TypeScript compartilhados
├── utils/
│   ├── api.ts              # Cliente fetch tipado
│   └── cn.ts               # clsx + tailwind-merge
├── styles/globals.css      # Tailwind + CSS variables (tema)
├── App.tsx                 # Rotas + AuthProvider + Toaster
└── main.tsx                # Entry point
```

---

## 🔒 Segurança

- **Senhas:** Argon2id (memory-hard, resistente a GPU)
- **JWT:** HS256, expiração curta (15min) + rotation de refresh token
- **Cookies:** HttpOnly, Secure (prod), SameSite=Lax, Path=/
- **CORS:** Restrito ao `FRONTEND_URL`
- **Validação:** Zod em todas as entradas (body, query, params, env)
- **Headers:** Helmet-like via Fastify (X-Frame-Options, etc.)

---

## 📄 Licença

MIT - Projeto educacional/experimental.
---

## 🛡️ Hardening e Qualidade (atualização)

### Banco de dados e migrations
- A pasta `backend/prisma/migrations/` contém a migration baseline versionada (`20261223000000_init`).
- **Banco novo:** `cd backend && npx prisma migrate deploy` (ou `npx prisma migrate dev` em desenvolvimento).
- **Banco existente criado com `db push`:** aplique o schema com `npm run db:push` e marque a baseline como aplicada:
  ```bash
  cd backend
  npx prisma db push
  npx prisma migrate resolve --applied 20261223000000_init
  ```
- Mudanças de schema desta atualização: `deleted_at` em `athletes`, `class_groups` e `users`; novas tabelas `refresh_tokens`, `password_reset_tokens` e `audit_logs`.

### Autenticação
- **Refresh token revogável:** cada refresh token tem um `jti` registrado em `refresh_tokens`; a rotação revoga o token anterior, o logout revoga a sessão atual e `POST /auth/logout-all` encerra todas as sessões do usuário.
- **Recuperação de senha:** `POST /auth/forgot-password` (resposta genérica, token com hash e validade de 1h) e `POST /auth/reset-password` (invalida tokens, revoga sessões e troca a senha). Telas `/forgot-password` e `/reset-password` no frontend.
- Sem SMTP configurado, o link de redefinição é registrado no log e retornado como `devResetUrl` apenas fora de produção. Variáveis: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `PASSWORD_RESET_EXPIRES_IN`.

### Rate limiting
- `@fastify/rate-limit` global (300 req/min por IP) e limites específicos: login (10/min), refresh (60/min), forgot-password (5/15min) e reset-password (10/15min).

### Auditoria
- Tabela `audit_logs` registra login (sucesso/falha), logout, troca de unidade, redefinição de senha, CRUD de atletas/turmas/usuários/unidades, branding, presença e graduação.
- Consulta: `GET /api/audit` (SUPER_ADMIN e TENANT_ADMIN), com filtros `action`, `entity`, `page` e `pageSize`.

### Presença e datas
- Check-in e exclusão de presença exigem `SUPER_ADMIN`, `TENANT_ADMIN` ou `MANAGER`.
- `GET /api/attendance` agora é paginado (`page`, `pageSize` até 200) e retorna `pagination`.
- Datas de check-in usam o dia local do servidor (não UTC), evitando deslocamento de dia.

### Soft delete
- Atletas, turmas e usuários são arquivados (`deleted_at`) em vez de excluídos fisicamente; presenças e histórico de graduação são preservados.
- Restauração: `POST /api/athletes/:id/restore` e `POST /api/classes/:id/restore` (SUPER_ADMIN/TENANT_ADMIN).

### Testes e CI
- Testes unitários com Vitest: `npm test` (raiz) ou `cd backend && npm test`.
- Workflow `.github/workflows/ci.yml`: build + testes do backend e build do frontend.


---

## 🔒 Atualização 24/12/2026 — Segurança, validação, performance e operação

### Bloqueio progressivo de login (lockout)
- Campos `failed_login_attempts` e `locked_until` em `users` (migration `20261224000000_lockout_and_attendance_index`).
- 5 falhas consecutivas → bloqueio de 15 min; 10 falhas → bloqueio de 1 h. Login bem-sucedido zera o contador.
- Resposta `429 Too Many Requests` com header `Retry-After` e mensagem genérica; eventos `auth.login_blocked` / `auth.login_failed` registrados em auditoria.
- Política isolada em `backend/src/utils/lockout.ts` com testes unitários.

### Troca de senha autenticada
- `POST /auth/change-password` (autenticado, exige senha atual, revoga todas as sessões e limpa o cookie).
- Botão **Senha** no header do frontend abre o modal de alteração; após sucesso o usuário é redirecionado ao login.
- Auditoria: `auth.change_password` e `auth.change_password_failed`.

### Validação de CPF, telefone e e-mail
- CPF com dígitos verificadores (`backend/src/utils/validation.ts`) aplicado nos schemas Zod de atleta (create/update).
- Telefone brasileiro validado (DDD 11–99 + 8/9 dígitos, celular iniciando em 9) em `phone`, `emergencyContactPhone` e `guardianPhone`.
- Frontend: máscaras de CPF e telefone em `frontend/src/utils/masks.ts` + validação no formulário de atleta.

### Performance da elegibilidade de graduação
- `GET /api/graduations/eligible` não carrega mais todas as presenças em memória: agrega no banco (`groupBy` + SQL com `MAX(promoted_at)`).
- Novo índice `attendances(tenant_id, athlete_id, check_in_date)`.
- Lógica de montagem dos candidatos isolada em `graduations.service.ts` com testes.

### Observabilidade e health check
- `GET /health` e `GET /health/ready` executam `SELECT 1` no banco e retornam `503` se o banco estiver indisponível.
- `GET /health/live` é o liveness (não consulta o banco).
- `GET /metrics` expõe contadores básicos (requisições, erros 5xx, distribuição por classe de status, latência média).
- Logs estruturados: `LOG_LEVEL` configurável, `x-request-id` propagado (aceita header de entrada), e logs autenticados enriquecidos com `userId` e `tenantId`.

### Exportação CSV
- `GET /api/athletes/export` (respeita filtros `search`, `belt`, `status`) e `GET /api/attendance/export` (filtros `date`, `classGroupId`, `athleteId`).
- CSV com `;`, BOM UTF-8 e proteção contra CSV injection; exportações registradas em auditoria (`athlete.export`, `attendance.export`).
- Botões **Exportar CSV** nas telas de Atletas e Check-in.

### Docker e backup
- `backend/Dockerfile` (multi-stage, roda `prisma migrate deploy` no start), `frontend/Dockerfile` (build Vite + Nginx com fallback SPA), `docker-compose.yml` (backend + frontend; PostgreSQL permanece no host via `host.docker.internal`, conforme `startup-project.md`).
- Subir: `docker compose up --build` (garanta `DATABASE_URL` com `host.docker.internal` no `.env`).
- Backup/restore: `./scripts/backup-db.sh [destino]` e `./scripts/restore-db.sh <arquivo.dump>` (requer `pg_dump`/`pg_restore`).

### CI
- `.github/workflows/ci.yml` agora sobe PostgreSQL 16 como service, aplica `prisma migrate deploy` em banco limpo, compila e roda os testes do backend; frontend continua com build.
- `.gitignore` deixou de ignorar `prisma/migrations/` (migrations são versionadas).
