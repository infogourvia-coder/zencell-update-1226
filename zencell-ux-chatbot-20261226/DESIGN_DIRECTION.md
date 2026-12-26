# Design Direction

## Status

**Phase 3 — PROVISIONAL DIRECTION RECORDED / DESIGN SIGN-OFF PENDING (2026-12-21).**

Phase 4 foundation implementation may proceed on this provisional direction per master prompt guardrails. **No final design sign-off** until real Inspo MCP research succeeds and the direction is confirmed/revised with evidence.

> **Provisional — pending real Inspo MCP research/sign-off.** This document captures a concrete working direction so Phase 4 foundation can start without inventing external research results.

### Phase 3 MCP blocker evidence (factual)

- User approved Inspo MCP use.
- `npx -y inspo-mcp install` exit 1: VS Code target failed with `Invalid JSON '{name:inspo,type:http,url:https://inspomcp.dev/api/mcp}'` (unquoted keys/values), "Nothing to write".
- Manual config added to `C:\Users\infog\.config\kilo\kilo.jsonc`: `"mcp": { "inspo": { "type": "remote", "url": "https://inspomcp.dev/api/mcp" } }` (JSON parse OK). No other files changed.
- This session/tool runtime exposes NO inspo/mcp tools (available tools checked; none contain inspo/mcp).
- Endpoint reachability probe: `GET https://inspomcp.dev/api/mcp` returned HTTP 405 Method Not Allowed (endpoint reachable; GET not accepted, expected for MCP endpoint).
- **Result:** MCP configured globally and endpoint reachable, but Inspo MCP tools are not callable in this session. No successful Inspo MCP research calls/results/URLs from Inspo tools yet. Phase 3 design sign-off remains pending until real Inspo research succeeds.
- Guardrail followed: no invented MCP results, no fake reference URLs/screenshots.

## Inputs / Evidence

- Master prompt exists one level up: `../ZenCell_Antigravity_Master_Prompt.md` (intent reference; not modified).
- Existing brand assets observed in repo: `public/zencell-logo.png`, OG image assets.
- Current product surface: public healthcare/B2B marketing site + CMS + CRM/admin (Next.js App Router, Tailwind/shadcn, next-intl).
- Working functionality to preserve: enquiry form submit to `/api/public/enquiries`, Turnstile, attribution, catalogue gate, tracking consent, CMS data loading, next-intl locale routing.

## Selected Provisional Direction

**Name:** `Clinical Editorial + Industrial Trust` (premium pharma B2B)

**Rationale:** ZenCell needs to feel credible to distributors, brand owners, and export buyers within seconds. The direction combines clinical clarity (clean layout, disciplined color, structured proof/process blocks) with editorial confidence (strong serif headlines, generous whitespace, deliberate hierarchy). It avoids generic bootstrap SaaS styling and avoids consumer-wellness softness.

### Candidate directions considered

| Direction | Description | Decision | Why |
|---|---|---|---|
| A. Clinical Editorial + Industrial Trust | Deep navy/ink base, warm orange action accent, editorial serif headlines, structured grids, calm surfaces, process/proof-led sections. | **Selected (provisional)** | Best fit for premium pharma B2B trust + conversion; aligns with existing ZenCell navy/orange logo identity; works for both marketing pages and dense CRM-adjacent brand system. |
| B. Sterile Corporate Minimal | Cool grays, all-sans typography, flat cards, minimal accent, highly neutral/corporate. | Rejected | Safe but forgettable; weak differentiation; risks looking like a generic template and underselling a premium manufacturer/partner brand. |

## Visual System Spec (Provisional)

### Color roles (refine existing navy/orange identity)

Use existing shadcn CSS variable names; values tuned for premium B2B.

| Role | Token / value intent | Usage |
|---|---|---|
| Canvas | `--background` near warm off-white (`40 20% 98%` / white) | Page background |
| Ink / primary | `--primary` deep navy (`213 68% 12%`) | Headlines, primary surfaces, nav/footer |
| Ink muted | `--foreground` / muted foreground slate-navy | Body text, secondary copy |
| Action accent | `--accent` / brand orange (`20 90% 52%`) | Primary CTAs, key highlights, active indicators (sparingly) |
| Support | muted teal/slate (`200 18% 36%` as supporting tone in custom classes) | Process/supporting accents, icons, subtle labels |
| Surface | white / `210 20% 99%` | Cards, forms |
| Surface alt | `210 20% 97%` | Section alternation |
| Border | `214 20% 90%` | Dividers, cards |
| Focus ring | orange accent | Keyboard focus visibility |
| Destructive | restrained red | Errors only |

Rules: orange is for action/emphasis only; never large orange backgrounds behind long text. No noisy gradients. Gradients only as subtle navy hero atmosphere.

### Typography

- **Display/headings:** `Source Serif 4` (Google, next/font) via `--font-display`. Editorial, credible, premium; weights 500-700.
- **Body/UI:** `Inter` (existing) via `--font-sans`. Clean operational readability.
- **Type scale (desktop / mobile):**
  - H1: 56/60 / 38/42, display serif, tight tracking
  - H2: 38/44 / 30/36, display serif
  - H3: 24/30 / 20/28, display serif or semibold sans
  - Body: 16/28
  - Small/meta: 13-14/20
  - Eyebrow: 11-12/16 uppercase, 0.22em tracking, semibold sans
- **Numerals/data:** tabular where useful in CRM; marketing uses normal figures.

### Spacing / layout

- Container: `max-w-7xl` (1280px) with `px-4 sm:px-6 lg:px-8`.
- Section vertical rhythm: 72-96px desktop, 56-72px mobile.
- Grid: 12-col mental model; common splits 7/5, 6/6, 4/4/4, 3/3/3/3.
- Card padding: 24-32px.
- Generous whitespace; avoid cramped multi-column text blocks.

### Radius, borders, shadows

- Radius: 6px (`--radius` 0.375rem) for controls, 12-16px for cards/panels. Slightly more disciplined than bubbly SaaS.
- Borders: 1px subtle slate; use borders + spacing over heavy shadows.
- Shadows: soft, low-opacity (`0 8px 24px rgba(11,42,74,0.06)` style). No dramatic drop shadows.

### Icon style

- `lucide-react` line icons, 1.5px feel, consistent sizing (16/20/24).
- Use icons to support scanning (proof points, process steps, contact methods), not decoration.

### Motion

- Subtle only: 150-220ms ease-out for hover/focus/accordion.
- Hero/load: optional gentle fade-up; respect `prefers-reduced-motion`.
- No parallax, no looping attention-grabbing animation.

### Image treatment

- Real photography only when licensed/available. **No unlicensed external images.**
- Current implementation uses abstract CSS atmosphere, gradient panels, grid/line motifs, and existing logo asset.
- Future: documentary manufacturing/packaging/lab photography; neutral color grading, natural light, no cheesy stock smiles.
- Product images: clean white/neutral background, consistent crop.

## Page-by-page Layout Plans (desktop + mobile)

### Home (`/`)

- **Hero (7/5 desktop, stacked mobile):** eyebrow + serif H1 brand promise + supporting paragraph; primary CTA "Request Partnership Details" and secondary "Explore Products"; trust micro-row (quality-focused processes, responsive partner support, documentation-ready communication - generic/verifiable). Right: structured visual panel with pathway/value cards and subtle navy atmosphere (no fake photo).
- **Proof strip:** 4 compact trust items (generic): Quality-focused operations, PCD/manufacturing/export support, Professional enquiry handling, Partner-ready documentation support. No certifications/stats invented.
- **Service pathways:** 3 cards (PCD Franchise, Third-Party Manufacturing, Export) with outcome-oriented copy and clear links.
- **Why ZenCell / capabilities:** 2-column: editorial copy + checklist of working principles; adjacent process/quality panel.
- **Featured products:** CMS-backed published products (existing data fetch) in clean catalogue cards; CTA to full range.
- **Compliance / responsibility note:** careful wording, no claims; "information for business/professional enquiry; availability subject to applicable regulations".
- **Enquiry CTA + form:** split layout with value copy/contact options and embedded enquiry form (existing submit/Turnstile/attribution logic).
- **Mobile:** single column, CTA buttons full-width where appropriate, sticky CTA remains.

### Products (`/products`)

- **Hero/header:** compact editorial header, breadcrumb/context, count/filters.
- **Catalogue grid:** responsive cards (image placeholder/system icon, name, dosage/form/strength/pack, category). Calm borders, clear "View details / Enquire".
- **Filters:** category/search (existing behaviour preserved) styled as clean control bar.
- **Bottom CTA:** enquiry/contact strip.
- **Mobile:** filters collapsible/simple; cards single-column.

### Product Detail (`/products/[slug]`)

- **Top:** breadcrumb + product name (serif) + category/form badges.
- **Main split:** product visual/info panel left; key facts/spec table right (composition, pack, strength, dosage form, category; only fields present).
- **Details blocks:** description, indication/use only if present in CMS data and verifiable; avoid medical claims.
- **CTA rail:** "Enquire about this product" (preselect product), WhatsApp/call secondary.
- **Compliance note:** professional/business information only.
- **Mobile:** stacked, CTA visible early.

### PCD Partnership (`/pcd-pharma-franchise`)

- **Hero:** partnership-led value proposition + CTA + territory/enquiry form anchor.
- **Who it's for / partnership model:** distributor/entrepreneur fit, clear expectations (generic).
- **Support/capabilities:** product range access, marketing material support, supply coordination, responsive communication (only generic claims).
- **Territory/process:** step-by-step enquiry → discussion → documentation/territory evaluation → onboarding (no guaranteed outcomes).
- **FAQ/compliance note:** factual, no income/monopoly guarantees unless verified in approved source.
- **Enquiry form:** existing enquiry type flow.

### Third-Party Manufacturing (`/third-party-manufacturing`)

- **Hero:** manufacturing partnership for brands/businesses; CTA to discuss requirements.
- **Capabilities:** dosage forms/services only as supported by existing site content/data; use "discuss available capabilities" where unknown.
- **Process:** requirement brief → feasibility/documentation → packaging/production planning → dispatch coordination (generic process, no certification claims).
- **Quality/compliance posture:** "quality-focused processes / compliance-oriented operations" (no GMP/ISO/WHO certification claim unless verified).
- **Enquiry form:** manufacturing enquiry type.

## Accessibility / Responsive Checklist

- [ ] Semantic landmarks: header/nav/main/footer/section headings in order.
- [ ] Visible `focus-visible` ring on links/buttons/inputs/controls.
- [ ] Text contrast meets WCAG AA against backgrounds (navy on white, white on navy, orange button text checked).
- [ ] Tap targets >= 44px for primary mobile controls.
- [ ] Forms: labels/required indicators, error/success states, Turnstile accessible container.
- [ ] Mobile nav keyboard/assistive operable (native disclosure or button with state).
- [ ] Images/icons: meaningful alt text; decorative icons `aria-hidden`.
- [ ] Reduced motion: disable/simplify transitions when `prefers-reduced-motion: reduce`.
- [ ] No information conveyed by color alone.
- [ ] Responsive at 360/390/768/1024/1280 widths without horizontal overflow.

## Inspo MCP Research Log

**No successful Inspo MCP tool calls/results/URLs recorded in this session.**

| Attempt | Result |
|---|---|
| `npx -y inspo-mcp install` | Exit 1; invalid JSON / nothing written |
| Manual `kilo.jsonc` MCP config add | Config parse OK; no session inspo tools exposed |
| `GET https://inspomcp.dev/api/mcp` | HTTP 405 (endpoint reachable; GET not accepted) |
| In-session inspo tool calls | None available / none successful |

## Next Design Actions

1. Make Inspo MCP callable in-session and run planned queries; record real results/URLs here.
2. Confirm/revise provisional direction based on real Inspo evidence.
3. Complete homepage-first Phase 4 implementation (foundation + homepage).
4. Extend system to Products, Product Detail, PCD, Third-Party Manufacturing pages.
5. QA responsive/accessibility and run lint/build gates.
6. Re-audit copy for regulated/medical/certification claims before publish.

## Phase 4 implementation note (2026-12-22)

- Implemented on provisional direction "Clinical Editorial + Industrial Trust" (pending real Inspo MCP sign-off).
- Home/public pages updated: home, products listing, product detail, PCD pharma franchise, third-party manufacturing, export, quality-compliance, about, contact, blog/legal surfaces (as present in codebase).
- Shared/public components updated for consistent hero/section/CTA/card/form styling and navigation/footer presentation; existing public enquiry submit, Turnstile, attribution, catalogue gate, tracking consent, CMS data loading, and next-intl locale routing preserved.
- Remaining visual QA: run local app and review desktop/mobile widths (360/390/768/1024/1280), navigation states, enquiry journeys (all enquiry types), form error/success states, typography/spacing contrast, image/media placeholders, and CMS-driven content rendering with screenshots.
