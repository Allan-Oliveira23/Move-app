# Move — Meus treinos

Aplicação web para montar treinos por dia da semana, marcar exercícios concluídos e anexar imagem ou vídeo a cada exercício.

## Rodar localmente com Supabase

```bash
cp .env.example .env
# Preencha DATABASE_URL e DIRECT_URL com os dados do projeto Supabase
npm install
npm run db:push
npm run dev
```

Abra `http://localhost:3000`.

## Tecnologia

- Next.js com React e TypeScript
- Prisma + PostgreSQL do Supabase para o banco e API em `app/api`
- IndexedDB para mídias no dispositivo; a etapa de sincronização com Supabase Storage depende da criação do bucket no projeto Supabase

### API disponível

- `GET` / `POST` `/api/workouts`
- `POST` `/api/exercises`
- `PATCH` / `DELETE` `/api/exercises/:id`

## Publicação: Vercel + Supabase

1. Crie um projeto no [Supabase](https://supabase.com/dashboard) e copie as URLs de conexão em **Connect**.
2. Copie `.env.example` para `.env`, preencha as variáveis e execute `npm run db:push`.
3. No painel da Vercel, importe este projeto e crie as mesmas variáveis em **Settings → Environment Variables**.
4. Faça o deploy. A Vercel executa `prisma generate` durante o build automaticamente.

> Não envie o arquivo `.env` para o Git. Ele contém a senha do banco.
