# AI Knowledge Assistant

API REST em desenvolvimento para responder perguntas com base em documentos do usuário usando RAG (Retrieval-Augmented Generation).

## Estado atual

Este repositório está na Fase 2. Nesta etapa estão disponíveis:

- Aplicação NestJS em TypeScript com modo estrito.
- Cadastro e login com senha armazenada usando Argon2id.
- JWT bearer com validade de 15 minutos e endpoint protegido para consultar o usuário autenticado.
- PostgreSQL 16 com extensão pgvector e migrações Prisma.
- Configuração de ambiente validada, Swagger, validação global de DTOs e testes.

Ainda não estão implementados: envio/processamento de documentos, embeddings, recuperação vetorial, integração com LLM, chat e observabilidade.

## Stack

- Node.js
- TypeScript
- NestJS
- PostgreSQL 16 e pgvector
- Prisma 7
- JWT e Argon2id
- Jest
- Swagger/OpenAPI
- ESLint e Prettier

O banco PostgreSQL/pgvector é executado localmente com Docker Compose. O provedor de IA e o fluxo RAG serão adicionados em fases posteriores.

## Pré-requisitos

- Node.js 24 ou versão compatível.
- npm 11 ou versão compatível.
- Docker Desktop com integração WSL habilitada e Docker Compose.

## Configuração e execução local

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

O `.env.example` contém credenciais locais exclusivamente para desenvolvimento. Defina `JWT_SECRET` como um valor aleatório com pelo menos 32 caracteres; não reutilize esse valor em produção. As demais variáveis configuram o banco Compose e a conexão da aplicação.

Instale dependências, suba o banco e aplique as migrações:

```bash
npm install
docker compose up -d database
npm run db:deploy
npm run start:dev
```

O PostgreSQL fica acessível apenas em `127.0.0.1:5433`; dentro do container, usa a porta padrão `5432`. Para desligar o banco sem apagar os dados persistidos:

```bash
docker compose down
```

Variáveis principais:

| Variável | Obrigatória | Padrão | Descrição |
|---|---:|---:|---|
| `NODE_ENV` | Não | `development` | Ambiente: `development`, `test` ou `production`. |
| `PORT` | Não | `3000` | Porta HTTP entre 1 e 65535. |
| `DATABASE_URL` | Sim | — | URL PostgreSQL usada pelo Prisma. |
| `JWT_SECRET` | Sim | — | Segredo de assinatura JWT, mínimo de 32 caracteres. |
| `POSTGRES_DB` | Sim para Compose | — | Nome do banco local. |
| `POSTGRES_USER` | Sim para Compose | — | Usuário do banco local. |
| `POSTGRES_PASSWORD` | Sim para Compose | — | Senha local do banco; não reutilizar em produção. |
| `POSTGRES_PORT` | Não | `5433` | Porta do host publicada pelo Compose. |

A aplicação ficará disponível em `http://localhost:3000`.

## Endpoints atuais

| Método | Caminho | Resposta |
|---|---|---|
| `GET` | `/` | Nome da API |
| `GET` | `/docs` | Interface Swagger/OpenAPI |
| `POST` | `/auth/register` | Cria usuário e retorna JWT (201) |
| `POST` | `/auth/login` | Valida credenciais e retorna JWT (200) |
| `GET` | `/auth/me` | Retorna o usuário identificado pelo JWT (requer bearer token) |
| `DELETE` | `/auth/me` | Exclui permanentemente a conta após confirmação da senha (204) |

Exemplo:

```bash
curl http://localhost:3000/
curl --head http://localhost:3000/docs
```

Cadastro:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"person@example.com","password":"replace-with-a-long-password"}'
```

O cadastro exige senha de 12 a 128 caracteres. A resposta inclui `accessToken` e dados públicos do usuário; nunca retorna o hash da senha. Para consultar o usuário autenticado, envie o token como `Authorization: Bearer <accessToken>`.

Os tokens expiram após 15 minutos. Nesta versão não há refresh tokens, logout com revogação, verificação de email nem rate limiting.

Para excluir a própria conta, envie o JWT e confirme a senha atual:

```bash
curl -X DELETE http://localhost:3000/auth/me \
  -H 'Authorization: Bearer COLE_SEU_ACCESS_TOKEN_AQUI' \
  -H 'Content-Type: application/json' \
  -d '{"currentPassword":"sua-senha-atual"}'
```

A exclusão é permanente. Após a confirmação, o registro do usuário é removido; o endpoint retorna `204` sem corpo. O guard consulta a existência da conta no banco em cada requisição protegida, então tokens antigos daquela conta deixam de autorizar chamadas.

## Testes e qualidade

Com `.env` configurado e o banco iniciado/migrado:

```bash
npm run build
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run lint
```

Para aplicar formatação aos arquivos TypeScript:

```bash
npm run format
```

Para criar e aplicar uma nova migração durante o desenvolvimento:

```bash
npm run db:migrate -- --name nome_da_mudanca
```

## Estrutura atual

```text
src/
  modules/
    auth/
    database/
    users/
  generated/prisma/   (gerado; ignorado pelo Git)
  app.controller.ts
  app.module.ts
  app.service.ts
  main.ts
test/
  app.e2e-spec.ts
prisma/
  migrations/
  schema.prisma
```

## Limitações conhecidas

- Não há upload ou processamento de documentos.
- pgvector está habilitado no banco, mas embeddings e busca vetorial ainda não foram implementados.
- Não há recuperação RAG nem geração por LLM.
- Não há logout com revogação geral de JWTs nem refresh tokens; a exclusão da conta invalida o acesso ao confirmar que o usuário não existe mais.
- Não há rate limiting, verificação de email ou redefinição de senha.
- Docker Compose executa apenas o banco; a API roda via npm no host.

## Documentação de projeto

- [Changelog](./CHANGELOG.md)
