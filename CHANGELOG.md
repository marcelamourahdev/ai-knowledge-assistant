# Changelog

Todas as mudanças notáveis do AI Knowledge Assistant serão registradas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added

- **Fase 0 — Planejamento (2026-12-05):** skill de mentoria técnica em `.cursor/skills/portfolio-engineering-mentor/SKILL.md`.
- **Fase 0 — Planejamento (2026-12-05):** roadmap com fases, critérios de conclusão, escopo do MVP, dependências candidatas e riscos.
- **Fase 0 — Planejamento (2026-12-05):** decisões arquiteturais iniciais registradas como propostas a validar.
- **Fase 1 — Configuração inicial (2026-12-06):** scaffold NestJS 11 com TypeScript estrito, configuração de ambiente validada, validação global de DTOs e documentação Swagger em `/docs`.
- **Fase 1 — Configuração inicial (2026-12-06):** endpoint inicial, testes unitário e end-to-end, ESLint, Prettier, `.env.example` e `.gitignore`.
- **Fase 2 — Banco e autenticação (2026-12-06):** Prisma 7 com PostgreSQL 16/pgvector, migrações, persistência de usuários, cadastro/login com Argon2id e proteção JWT bearer.
- **Fase 2 — Banco e autenticação (2026-12-06):** endpoints `POST /auth/register`, `POST /auth/login`, `GET /auth/me` e `DELETE /auth/me`; exclusão permanente exige JWT válido e confirmação da senha atual.
- **Fase 2 — Banco e autenticação (2026-12-06):** ambiente Docker Compose local, invalidação de tokens após exclusão da conta e testes de integração HTTP.
- **Planejamento:** definido frontend web em aplicação Next.js com BFF integrado, sem serviço BFF independente.
- **Fase 3 — Documentos (2026-12-08):** endpoints autenticados para upload TXT/PDF, listagem paginada, consulta e exclusão com isolamento por proprietário.
- **Fase 3 — Documentos (2026-12-08):** extração síncrona, limite de 10 MB, armazenamento local de originais, metadados/texto extraído no PostgreSQL e migração Prisma.
- **Fase 3 — Documentos (2026-12-08):** testes unitários e e2e aprovados com PostgreSQL local; migrações aplicadas sem pendências.

### Changed

- **Fase 1 — Configuração inicial (2026-12-06):** README atualizado com instruções de execução, endpoints e limitações que refletem o estado implementado.
- **Fase 2 — Banco e autenticação (2026-12-06):** README atualizado com configuração local do banco, autenticação, endpoints e limitações da fase.
- **Planejamento:** roadmap atualizado para incluir frontend web com BFF no MVP, criar a Fase 11 de interface web e BFF e deslocar Docker, documentação e revisão técnica para as Fases 12 a 14.
- **Fase 3 — Documentos (2026-12-08):** README atualizado com configuração, endpoints, exemplo de upload e limitações conhecidas.

### Security

- **Fase 2 — Banco e autenticação (2026-12-06):** aplicado override para atualizar `effect` transitivo a uma versão corrigida, mantendo Prisma 7.10.1.

