# AI Knowledge Assistant

API REST em desenvolvimento para respostas baseadas em documentos do usuário por meio de RAG (Retrieval-Augmented Generation).

## Estado atual

Este repositório está na Fase 1: estrutura inicial do projeto NestJS. Nesta etapa estão disponíveis:

- Aplicação NestJS em TypeScript com modo estrito.
- Configuração de ambiente com validação.
- Endpoint HTTP inicial.
- Documentação OpenAPI/Swagger.
- Validação global de DTOs.
- Jest para testes unitários e end-to-end.
- ESLint e Prettier.

Ainda não estão implementados: autenticação, usuários, banco de dados, documentos, embeddings, recuperação vetorial, provedores de IA, chat e observabilidade.

## Stack

- Node.js
- TypeScript
- NestJS
- Jest
- Swagger/OpenAPI
- ESLint e Prettier

PostgreSQL com pgvector, Prisma e provedores de IA serão introduzidos nas fases previstas pelo [roadmap](./ROADMAP.md).

## Pré-requisitos

- Node.js 24 ou versão compatível.
- npm 11 ou versão compatível.

## Instalação

```bash
npm install
```

## Configuração

Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

Variáveis da Fase 1:

| Variável | Obrigatória | Padrão | Descrição |
|---|---:|---:|---|
| `NODE_ENV` | Não | `development` | Ambiente: `development`, `test` ou `production`. |
| `PORT` | Não | `3000` | Porta HTTP entre 1 e 65535. |

## Executar

```bash
npm run start:dev
```

A aplicação ficará disponível em `http://localhost:3000`.

## Endpoints atuais

| Método | Caminho | Resposta |
|---|---|---|
| `GET` | `/` | Nome da API |
| `GET` | `/docs` | Interface Swagger/OpenAPI |

Exemplo:

```bash
curl http://localhost:3000/
curl --head http://localhost:3000/docs
```

## Testes e qualidade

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

## Estrutura inicial

```text
src/
  app.controller.ts
  app.controller.spec.ts
  app.module.ts
  app.service.ts
  main.ts
test/
  app.e2e-spec.ts
```

## Limitações conhecidas

- Não há persistência.
- Não há autenticação ou controle de acesso.
- Não há upload ou processamento de documentos.
- Não há embeddings, pgvector ou RAG.
- Não há health check próprio além da resposta HTTP inicial.
- Não há Docker Compose nesta fase.

## Documentação de projeto

- [Changelog](./CHANGELOG.md)
- [Roadmap](./ROADMAP.md)
- [Decisões arquiteturais](./DECISIONS.md)
- [Skill de padronização](./.cursor/skills/portfolio-engineering-mentor/SKILL.md)
