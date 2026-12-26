<h1 align="center">Zencell CRM</h1>

<p align="center">
  <strong>Zencell Healthcare Private Limited</strong>
</p>

<p align="center">
<img alt="Zencell CRM" src="public/images/opengraph-image.png" />
</p>

<p align="center">
A healthcare CRM and operations platform for Zencell Healthcare — built with Next.js 16, React 19, TypeScript, PostgreSQL (Prisma 7) and shadcn/ui.
</p>

<p align="center">
  <a href="LICENSE">
    <img alt="License" src="https://img.shields.io/badge/license-MIT-blue.svg">
  </a>
</p>

## Features

- **Accounts & contacts** — client companies, people, roles and full change history
- **Leads, targets & pipeline** — prospect lists, lead statuses, deals by sales stage with manager approval before qualification
- **Activities** — calls, meetings, emails and notes linked to any client or deal
- **Products & contracts** — service catalogue and contract lifecycle with renewal reminders
- **Invoices** — line items, VAT, multi-currency, invoice series, payments and PDF export
- **Projects** — Kanban boards with sections, tasks, owners and due dates
- **Roles** — admin, manager and user; users only see records assigned to them
- **Audit log & soft delete** — every change is tracked, deleted records can be restored
- **Automation** — follow-up cadences, care tasks and renewal reminders via Inngest
- **i18n** — English and Hindi (extensible)

## Getting started

Requirements: Node.js ≥ 22.12, pnpm 11, Docker.

```bash
pnpm install

cp .env.example .env              # DATABASE_URL for local Postgres
cp .env.local.example .env.local  # fill BETTER_AUTH_SECRET, EMAIL_ENCRYPTION_KEY, ADMIN_EMAIL (see comments)

pnpm inngest:up                   # Postgres + Inngest dev server
pnpm db:migrate
pnpm db:seed                      # lookup tables + admin user (ADMIN_EMAIL)
pnpm dev                          # http://localhost:3000
```

Sign-in uses a one-time email code. Without an email provider (`RESEND_API_KEY`) the code is not sent; read it from the database instead:

```bash
docker exec zencell-dev-postgres psql -U zencell -d zencell \
  -c 'select value from verification order by "createdAt" desc limit 1;'
```

### Docker

`docker compose up -d` runs the full stack (app, Postgres, Inngest). See `.env.docker` for the variables it reads.

## Credits

Zencell CRM is built for Zencell Healthcare Private Limited and is based on [NextCRM](https://github.com/pdovhomilja/nextcrm-app) by Pavel Dovhomilja and [PharmaCRM](https://github.com/emmasaf/pharmacrm), both released under the MIT license.

## License

[MIT](LICENSE)
