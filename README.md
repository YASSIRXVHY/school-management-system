# School Management System (SMS)

Full-stack web application for administrators, teachers, and students: profiles, classes, attendance, grades, fees, notifications, audit trail, exports (PDF/Excel), and dark mode UI.

## Prerequisites

- Node.js 20+
- **PostgreSQL** reachable via `DATABASE_URL` in `backend/.env`

### If `npx prisma db push` fails with **P1001** (“Can’t reach database server”)

Postgres is not running (or the URL is wrong). On Windows the quickest fix is usually **Neon** (free, no local install):

1. Open [https://neon.tech](https://neon.tech) and sign in.
2. Create a project → **Connection string** / URI (copy the `postgresql://…` value).
3. In `backend/.env`, set `DATABASE_URL="…that URI…"` (include `?sslmode=require` if Neon shows it).
4. Run again: `npx prisma db push` then `npm run db:seed`.

Other options: install **Docker Desktop** and run `docker compose up -d` from this repo, or install **PostgreSQL for Windows** and create database `school_management` with user/password matching your URL.

## Quick start

1. **Database**

   ```bash
   # Option A: Neon — paste URI into backend/.env as DATABASE_URL (see above)

   # Option B: Docker (requires Docker Desktop)
   docker compose up -d
   ```

2. **Backend**

   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma db push
   npm run db:seed
   npm run dev
   ```

   API: `http://localhost:4000` · Health: `GET /health`

3. **Frontend**

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. The Vite dev server proxies `/api` to the backend.

## Demo accounts (after seed)

| Role    | Email               | Password     |
|---------|---------------------|--------------|
| Admin   | admin@school.edu    | Admin123!    |
| Teacher | teacher@school.edu  | Teacher123!  |
| Student | student@school.edu  | Student123!  |

First-time install: if the database has no users, you can call `POST /api/auth/bootstrap-admin` once to create the first admin (disabled once any user exists).

## Production build

```bash
# Backend
cd backend && npm run build && node dist/index.js

# Frontend
cd frontend && npm run build && npm run preview
```

Set `JWT_SECRET` to a long random value, restrict `CORS_ORIGIN` to your frontend origin, and use a managed PostgreSQL instance for production.

## Security notes

- Passwords hashed with bcrypt; API auth via JWT (`Authorization: Bearer`).
- Helmet, CORS, rate limiting on login, Zod validation on inputs, Prisma parameterized queries (SQL injection mitigation).
- XSS: React escapes output by default; sanitize any future rich text.

## License

Demo / educational use. Adapt for your school’s policies and compliance requirements.
