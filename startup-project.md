# CONTEXTO E OBJETIVO
Atue como um Arquiteto de Software Sênior. Preciso iniciar a base (boilerplate/start-up) de uma aplicação web modular e escalável. No futuro, este núcleo servirá como painel administrativo para diferentes domínios (ERP, CMS/gestor de sites, repositório de conteúdo ou sistema de controle/cadastro).

**IMPORTANTE:** Não implemente regras de negócio desses módulos futuros agora. O escopo desta etapa inicial é **exclusivamente**:
1. Estruturação da arquitetura base (Frontend + Backend) dockerizada.
2. Banco de dados relacional PostgreSQL persistente (conectando à minha instância PostgreSQL já existente na máquina local via `host.docker.internal` ou rede configurável via `.env`).
3. Sistema completo de autenticação e controle de acesso **Multi-Tenant** com RBAC (Role-Based Access Control).
4. Interface de Login e um Dashboard shell (casca vazia/esqueleto administrativo) para o usuário autenticado.

---

# STACK TECNOLÓGICA E BIBLIOTECAS
- **Backend:**
  - Node.js + TypeScript + **Fastify** (alta performance e tipagem nativa).
  - **Prisma ORM** para schema, migrations e seed.
  - **Zod** para validação rigorosa de payloads e variáveis de ambiente.
  - Autenticação stateless com **JWT** (`@fastify/jwt`) + Refresh Token em HTTP-Only Cookie (`@fastify/cookie`) e hash de senha com `bcryptjs` ou `argon2`. Zero estado volátil em memória (RAM).
- **Frontend:**
  - **React 18+ + TypeScript + Vite**.
  - **Tailwind CSS** + **shadcn/ui** (componentes acessíveis e customizáveis, sem visual genérico).
  - **Lucide React** (`lucide-react`) para iconografia limpa e consistente.
  - **Sonner** (`sonner`) para notificações Toast modernas e empilháveis.
  - **React Router DOM** (`react-router-dom`) para proteção de rotas privadas/públicas e **React Hook Form + Zod** para formulários.
- **Infraestrutura:**
  - `Dockerfile` otimizado para backend e frontend + `docker-compose.yml` prontos para rodar a aplicação.
  - **NÃO crie container de PostgreSQL:** Configure a `DATABASE_URL` no `.env.example` apontando para o **PostgreSQL já rodando localmente na máquina host** (`postgresql://usuario:senha@host.docker.internal:5432/nome_banco?schema=public`) com `extra_hosts: ["host.docker.internal:host-gateway"]` no `docker-compose.yml`.

---

# MODELAGEM DE DADOS (MULTI-TENANT + RBAC)
Crie o `schema.prisma` e um script `prisma/seed.ts` contemplando:
1. **Tenants (`tenants`):** Suporte a múltiplas organizações/empresas isoladas (`id` UUID, `name`, `slug` único, `isActive`, `createdAt`, `updatedAt`).
2. **Usuários (`users`):** (`id` UUID, `name`, `email` único, `passwordHash`, `isActive`, `createdAt`, `updatedAt`).
3. **Vínculo e Níveis de Acesso (`tenant_users`):** Tabela associativa permitindo que um usuário pertença a um ou mais tenants com um Enum `Role`:
   - `SUPER_ADMIN`: Acesso global à plataforma e gestão de tenants.
   - `TENANT_ADMIN`: Administrador total dentro do seu tenant (gerencia usuários e configurações da sua organização).
   - `MANAGER`: Gerente operacional dentro do tenant (acesso a cadastros e relatórios, sem alterar configurações críticas).
   - `USER`: Acesso padrão operacional/leitura dentro do tenant.
4. **Seed Inicial:** Popule automaticamente:
   - Um Tenant padrão (`Organização Principal`, slug `organizacao-principal`).
   - Um segundo Tenant de teste (`Filial Demo`, slug `filial-demo`) para validar a troca de contexto multi-tenant no header.
   - Um usuário administrador inicial (`admin@sistema.com` / `Admin@123`) vinculado como `SUPER_ADMIN` / `TENANT_ADMIN`.

---

# DIRETRIZES DE UI/UX E CSS (CRÍTICO)
- **Estética:** Design moderno, limpo, minimalista e elegante (inspirado em Linear, Stripe e Vercel). Paleta neutra refinada (tons de Slate/Zinc com alto contraste e modo claro/escuro opcional ou tema claro sofisticado), tipografia `Inter` ou `Plus Jakarta Sans`, bordas sutis (`1px`), sombras suaves e micro-interações fluidas.
- **PROIBIÇÃO ABSOLUTA DE DIÁLOGOS NATIVOS:** Nunca utilize `alert()`, `confirm()` ou `prompt()` nativos do navegador.
  - **Feedbacks (erros de login, sucesso, avisos):** Use exclusivamente o **Sonner** (`toast.success`, `toast.error`, etc.) estilizado.
  - **Confirmações (ex: sair do sistema / logout):** Use um **Modal Temático Customizado** (via `AlertDialog` / `Dialog` do shadcn/ui com backdrop blur, ícone de alerta da Lucide e botões claros de cancelar/confirmar).
- **Telas desta etapa:**
  1. **Tela de Login (`/login`):** Layout split-screen elegante (lado esquerdo com identidade visual discreta/institucional e lado direito com formulário limpo), validação em tempo real com Zod, toggle de exibir/ocultar senha, estado de loading no botão e feedback via Toast.
  2. **Dashboard Shell (`/dashboard` - Rota Protegida):**
     - **Sidebar recolhível:** Navegação estruturada por grupos ("Principal", "Administração" visível conforme `Role`) com itens placeholder prontos para futuros módulos.
     - **Header superior:** Breadcrumb da página atual, **Seletor de Tenant** funcional (trocando o tenant ativo no contexto/token), badge estilizado exibindo a `Role` do usuário no tenant ativo, e menu de perfil com botão "Sair" que aciona o **Modal Customizado de Confirmação**.
     - **Área Principal:** Cartão de boas-vindas personalizado com os dados do usuário, tenant selecionado, nível de permissão atual e cards informativos do status do ambiente.

---

# ORDEM DE EXECUÇÃO
Para garantir código limpo e completo sem truncamentos:
1. Primeiro, exiba a árvore de diretórios proposta (`backend/`, `frontend/`, `docker-compose.yml`).
2. Implemente a infraestrutura Docker (`docker-compose.yml`, `Dockerfiles`, `.env.example`) e o **Backend** completo (`schema.prisma`, `seed.ts`, rotas de auth `/login`, `/me`, `/switch-tenant` e middlewares de verificação JWT + Tenant + RBAC).
3. Em seguida, implemente o **Frontend** completo com configuração do Tailwind/shadcn, contexto de Autenticação/Tenant, tela de Login e Dashboard Shell.
4. Ao final, liste os comandos exatos para gerar a migration/seed no PostgreSQL local e subir os containers.