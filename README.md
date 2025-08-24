# KPI Tool (Customer Satisfaction + Referral)

- Frontend: HTML/CSS/JS (static)
- Backend: Node.js + Express
- DB: Neon (Postgres) via `pg`

## Setup

1) Copy `.env.example` to `.env` and set `DATABASE_URL` from Neon (include `sslmode=require`).
2) Install dependencies:
   - `npm init -y`
   - `npm i express pg dotenv cors`
   - `npm i -D nodemon`
3) Run migrations:
   - `npm run migrate`
4) Start dev server:
   - `npm run dev`
5) Open:
   - http://localhost:3000/  (customer form)
   - http://localhost:3000/admin  (admin dashboard)