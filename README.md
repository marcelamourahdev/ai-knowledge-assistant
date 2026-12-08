# AI Knowledge Assistant

API REST em desenvolvimento para responder perguntas com base em documentos do usuário usando RAG (Retrieval-Augmented Generation).

## Estado atual

Este repositório está na Fase 3. Nesta etapa estão disponíveis:

- Aplicação NestJS em TypeScript com modo estrito.
- Cadastro e login com senha armazenada usando Argon2id.
- JWT bearer com validade de 15 minutos e endpoint protegido para consultar o usuário autenticado.
- PostgreSQL 16 com extensão pgvector e migrações Prisma.
- Upload autenticado de arquivos TXT e PDF com extração síncrona de texto, limite de 10 MB e isolamento por proprietário.
- Armazenamento local do original e persistência de metadados/texto extraído no PostgreSQL.
- Configuração de ambiente validada, Swagger, validação global de DTOs e testes.

Build, lint, testes unitários e testes HTTP end-to-end da Fase 3 passaram com PostgreSQL local. Ainda não estão implementados: embeddings, recuperação vetorial, integração com LLM, chat e observabilidade.

## Stack

- Node.js
- TypeScript
- NestJS
- PostgreSQL 16 e pgvector
- Prisma 7
- Multer e `pdf-parse`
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
| `DOCUMENT_STORAGE_PATH` | Não | `./storage/documents` | Diretório local para os arquivos originais; é ignorado pelo Git. |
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
| `POST` | `/documents` | Envia documento `multipart/form-data` (requer bearer token) |
| `GET` | `/documents` | Lista documentos do usuário autenticado (`limit` e `offset`) |
| `GET` | `/documents/:id` | Consulta metadados de um documento próprio |
| `DELETE` | `/documents/:id` | Exclui documento próprio (204) |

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

A exclusão é permanente. Após a confirmação, o registro do usuário e os documentos relacionados são removidos; o endpoint retorna `204` sem corpo quando a limpeza é bem-sucedida. O guard consulta a existência da conta no banco em cada requisição protegida, então tokens antigos daquela conta deixam de autorizar chamadas.

Para enviar um documento, o endpoint aceita apenas TXT em UTF-8 ou PDF com texto extraível, até 10 MB por arquivo:

```bash
curl -X POST http://localhost:3000/documents \
  -H 'Authorization: Bearer COLE_SEU_ACCESS_TOKEN_AQUI' \
  -F 'file=@./meu-documento.txt'
```

Listagem, consulta e exclusão exigem o mesmo bearer token. A listagem é paginada com `limit` (padrão 50, máximo 100) e `offset` (padrão 0). Os detalhes retornam metadados, nunca o texto extraído nem o caminho de armazenamento. Documentos de outros usuários respondem como não encontrados.

Os originais são gravados em um diretório por usuário, com nomes gerados pelo servidor e permissões restritas no filesystem. Metadados e texto extraído ficam no PostgreSQL para a futura indexação. PDF escaneado, OCR, filas e substituição de arquivo não fazem parte desta fase; envie um novo documento se precisar substituir um arquivo.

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
    document-storage/
    documents/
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

- PDFs escaneados/imagens não têm OCR; são recusados quando não há texto extraível.
- O processamento é síncrono e limitado a 10 MB por arquivo; não há filas.
- O armazenamento original é local e não é compartilhado entre instâncias da API; o deployment distribuído requer uma solução de armazenamento compartilhado.
- PostgreSQL e filesystem não participam da mesma transação; falhas de disco durante uma exclusão podem exigir limpeza operacional de arquivos órfãos.
- pgvector está habilitado no banco, mas embeddings e busca vetorial ainda não foram implementados.
- Não há recuperação RAG nem geração por LLM.
- Não há logout com revogação geral de JWTs nem refresh tokens; a exclusão da conta invalida o acesso ao confirmar que o usuário não existe mais.
- Não há rate limiting, verificação de email ou redefinição de senha.
- Docker Compose executa apenas o banco; a API roda via npm no host.

## Documentação de projeto

- [Changelog](./CHANGELOG.md)
