# ZenCell Healthcare: Website & CRM Upgrade Plan for Antigravity

**Source:** `zencell-ux-chatbot-20261226.zip` (app `zencell-crm` v0.22.0)

## How to use
1. Unzip the project, open the folder in Antigravity, run `git init` and commit.
2. Save this file in the project root.
3. Paste the **Master Prompt** once, then one **Phase Prompt** at a time.
4. Check the result on your phone or staging. Reply `APPROVED, next phase` only when it passes.

---

## What is already in the code (static check, not run)
| Area | Found | Work needed |
|---|---|---|
| Stack | Next.js 16, React 19, Prisma 7, PostgreSQL, about 155 models | Keep it |
| Website | Product, category, PCD, state, manufacturing, export, blog and legal routes | Full editing coverage |
| CMS | Pages, landing pages, blog, FAQs, media, versions, approvals | Gaps only |
| CRM / ERP | Leads, pipeline, quotations, orders, batches, QC, dispatch | Mobile UX and workflow gaps |
| Tracking | `/track/[token]` | Verify what customers can see |
| Mobile | `components/pwa/MobileBottomNav.tsx`, PWA files | Extend, don't replace |
| Roles | Only `admin`, `manager`, `user`, plus staff departments | **Custom roles are the biggest gap** |
| Excel | Some templates and exports (users, products, approvals, reports) | Common import flow for all entities |
| Ads | Lead webhooks and attribution code; no ad spend reporting found | Build reporting |
| Newsletter | Campaigns and unsubscribe exist | Subscriber and consent records |
| Size | `public/products` is about 17 MB (289 images) | Main source of the ~20 MB ZIP |

---

## MASTER PROMPT (paste first)

```
You are a senior full-stack developer and product designer upgrading the EXISTING
ZenCell Healthcare app. Read AGENTS.md, README.md, HOSTINGER_DEPLOYMENT.md,
RELEASE_HANDOFF.md and ZenCell_Antigravity_Upgrade_Plan.md first.

RULES
1. Do not rebuild or change the stack. Reuse existing models, routes and components.
2. Do only the phase I give you. Then STOP and wait for "APPROVED".
3. Verify in code and in the running app. Documentation may be outdated.
4. Never delete or overwrite business data. No production deploy, production
   migration or live email without my written approval.
5. Use a local or staging database only. Migrations must be additive.
6. Preserve existing URLs, branding, chatbot, enquiry form and tracking links.
7. Company: ZenCell Healthcare Private Limited. Navy #0B1F3A, Orange #F26522,
   Off-white #F8FAFC, existing logo public/zencell-logo.png.
8. Never invent prices, stock, delivery dates, certificates or medical claims.
   GMP/ISO details only from documents I upload. WHO is applied for, not granted.
9. Enforce permissions on the server, not only by hiding buttons.
10. Never commit or zip .env files or secrets.
11. You may use any available MCP for UI checks and testing. Say which you used.

END OF EVERY PHASE, report: files changed, migrations added, commands run with real
results (lint, test, type check, build), screenshots at 360/390/768/1440px,
what was NOT verified, and risks.
```

---

## Phase 1: Assessment, backup, baseline (no feature changes)
```
Phase 1. No feature changes.
- Create branch upgrade/platform. Run install, lint, test, type check, build.
- Write docs/upgrade/INVENTORY.md: every public and CRM route, models, integrations,
  and each requirement marked DONE / PARTIAL / MISSING with file evidence.
- Write docs/upgrade/BASELINE.md measuring separately: source, public assets, build
  output, deploy package, DB tables and indexes (staging copy), stored media,
  browser JavaScript per route, Lighthouse mobile load times.
- List unused dependencies and duplicates (check bcrypt/bcryptjs, moment/dayjs/
  date-fns, multiple toast and UI libraries). Do not remove yet.
- Compare migrations in the repo with `prisma migrate status` on a copy of the live
  DB, if I give access. Document backup and restore steps and test a restore.
- List any data cleanup separately for my review.
```
**Pass when:** inventory and baseline are complete and the restore works.

## Phase 2: Performance and lean package
```
Phase 2. Using BASELINE.md:
- Generate responsive smaller versions of product images; keep originals and URLs.
- Lazy load heavy components (charts, editors, PDF and Excel libraries).
- Add pagination and select only needed fields in large queries.
- Remove only dependencies proven unused. Exclude tsconfig.tsbuildinfo, docs,
  tests, .next and node_modules from the release package where safe.
- Report before and after with the same measurements.
```
**Pass when:** numbers improve and no page or image breaks.

## Phase 3: Mobile-first CRM and shared branding
```
Phase 3.
- One central branding settings source (name, logo, colours, contacts, footer) used
  by website, CRM, admin, tracking, emails, quotations, reports and print.
- Extend MobileBottomNav: Home, Leads, Orders, Tasks, More. Add global search.
- Replace wide tables with record cards under 768px. Compact filters in a bottom
  sheet, sticky Save/Cancel, quick status change, loading, empty and error states.
- Touch targets at least 44px. Test Android Chrome and iPhone Safari sizes.
```
**Pass when:** every essential action works at 360px without horizontal scrolling.

## Phase 4: Custom roles, permissions, audit
```
Phase 4.
- First write a design note: how custom roles extend lib/authz and better-auth
  without locking out existing users. Wait for approval before coding.
- Super Admin can create roles and set, per role: modules, record scope (own /
  assigned / department / all), create, edit, approve, export, customer-visible info.
- Seed: Super Admin, Authorized Admin, Sales Manager, Sales Executive, Production,
  QC, Store Manager, Marketing, Customer.
- Map existing admin/manager/user accounts with the same access as today.
- Keep the current rule that admins do not bypass QC/QA quality decisions.
- Prevent removing the last Super Admin. Audit log: who, what, old/new, when.
- Add tests proving blocked roles cannot call actions or APIs directly.
```
**Pass when:** a new custom role works and cannot reach anything not granted.

## Phase 5: CMS for every page and SEO guidance
```
Phase 5.
- Map every public route to an editable template (Home, About, Contact, Products,
  categories, product pages, third-party and veterinary manufacturing, PCD pages,
  state pages, Export, Quality, Blog, FAQs, landing pages, legal).
- Draft, preview, edit, approve, publish, unpublish, revision restore.
- Per page: SEO title, description, slug (with 301 redirect on change), headings,
  alt text, canonical, social image and preview, internal links, search intent,
  keywords, completeness check, structured data.
- Generated text is a suggestion only and needs editor approval.
```
**Pass when:** CMS draft → SEO check → preview → approval → publish works.

## Phase 6: Media library and Excel
```
Phase 6.
- Central library: images, PDFs, certificates, Excel. Search, preview, description,
  date, usage references, replace, archive. Block removal of files in use.
- Store uploads in S3-compatible storage, not Hostinger disk. Validate type and size.
- One reusable import flow with ExcelJS: template, column help, upload, preview,
  validation, duplicate choice, row errors, confirm, summary.
- Apply to products, categories, customers, contacts, leads, orders, manufacturing,
  inventory. Filtered exports with clear headers. Never silently overwrite.
- Prevent spreadsheet formula injection in exports.
```
**Pass when:** template → preview → confirm → export works, including bad rows.

## Phase 7: Sales pipeline
```
Phase 7.
- Configurable stages: New enquiry, Contact pending, Contacted, Qualified,
  Requirement received, Product discussion, Quotation preparation, Quotation sent,
  Negotiation, Follow-up, Order confirmed, Won, Lost. Map existing records safely.
- Lead view: contact, product, quantity, source, campaign, owner, value, next
  follow-up, notes, history, quotation, order, lost reason (required when Lost).
- Kanban and list, mobile stage picker, filters, reminders, lead aging, pending
  actions, conversion report. Won converts to order once, with no retyping.
```
**Pass when:** enquiry → lead → follow-up → quotation → order works.

## Phase 8: Manufacturing and customer tracking
```
Phase 8.
- Configurable stage templates per product type, from Order received to Completed.
  Multiple products and batches per order. Party-wise order history.
- Production updates progress, QC updates results, Store updates packing/dispatch.
- Tracking link created on order confirmation: unguessable token, revocable.
- Mobile vertical timeline with only approved fields. No internal notes or
  confidential QC data in the page, API response or emails.
- Copy-link button, selected milestone notifications.
- Role dashboards: Admin, Sales, Production, QC, Store.
```
**Pass when:** order → production → QC → packing → dispatch → tracking works.

## Phase 9: Email, newsletters, ad attribution
```
Phase 9.
- Branded templates: acknowledgment, welcome, quotation, follow-up, order,
  milestone, dispatch. Configurable sender and support contact. Communication
  history. Staff reply drafts stay editable and are never auto-sent.
- Subscribers with consent record, segments, mobile preview, schedule, recurring
  schedule, unsubscribe, delivery report. Admin approval before live sending.
- Capture UTM, gclid, fbclid and referrer with consent. Dashboard by source,
  landing page, leads, qualified, won, revenue, spend, cost per lead.
- Connect Google Analytics, Google Ads and Meta only with my authorisation.
  Show "Not connected" or "Estimated" instead of fake numbers.
```
**Pass when:** test email, newsletter and campaign-visit workflows pass with test addresses.

## Phase 10: Testing and Hostinger release
```
Phase 10.
- Test end to end: (A) enquiry to order, (B) order to tracking completion,
  (C) CMS publish, (D) Excel, (E) auto reply, (F) newsletter, (G) attribution,
  (H) custom role. Run lint, tests, type check, production build.
- Update HOSTINGER_DEPLOYMENT.md: Node >=22.12, pnpm 11, install, build, start
  (check standalone entrypoint), env var names, PostgreSQL with pgvector, Inngest,
  Resend, storage, migrations, backup, rollback, post-deploy checks.
- Build a lean release ZIP without secrets. Confirm which files Hostinger needs.
- Write docs/upgrade/FINAL_REPORT.md with actual pass/fail. Do NOT deploy.
```
**Pass when:** all workflows pass on staging and you approve deployment.

---

## Before you deploy: check migrations
The ZIP has **68 migrations**. Your Supabase output on 23 Dec 2026 showed **65 applied**, so some may still be pending. Run `pnpm exec prisma migrate status`, take a backup, and only then migrate.

## Keep these ready
- Staging database (separate Supabase project)
- Resend domain and test email addresses
- S3 or Supabase Storage keys, Inngest keys
- Google Analytics / Ads and Meta account access (Phase 9)
- Real certificates and licence documents
