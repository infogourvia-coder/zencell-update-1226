# ZenCell Public Website CMS Audit (Phase 10)

## Summary
The public site under `app/[locale]/(site)/` already integrates with Prisma CMS models:
`web_SiteSettings`, `web_Pages`, `web_PageSections`, `web_PageVersions`, `web_LandingPages`, `web_BlogPosts`, `web_Faqs`, `web_Media`, `web_Approvals`, and `crm_Products`.

## Route-by-Route Coverage

| Public Route | CMS Source | Status | Remaining Fallbacks |
|---|---|---|---|
| Layout (header, topbar, menus, footer, phone, WhatsApp, email, logo, OG image) | `web_SiteSettings` (`header_menu`, `footer_links`, `topbar_tagline_*`, `header_subtitle_*`, `footer_about_*`, `footer_note_*`, `business_hours_*`, `default_og_image`) | **CMS-backed** | Brand fallback strings render only when DB row is empty |
| `/[locale]` (Home) | `web_Pages` (`slug = "home"`) + `web_PageSections` (`enabled`, `order`) + `crm_Products` + `web_Approvals` | **Partial (CMS override)** | Default `trustPoints`, `categories`, and `services` render if no published `home` CMS page exists; run `seedInitialWebsitePages()` to migrate into editable Drafts safely |
| `/[locale]/[slug]` (Dynamic CMS pages) | `web_Pages` + `web_PageSections` (`enabled`, `order`) | **CMS-backed** | Supports authorized `?preview=1` (active `admin`/`manager` only) |
| `/[locale]/about`, `/pcd-pharma-franchise`, `/third-party-manufacturing`, `/export`, `/quality-compliance`, `/privacy-policy`, `/terms`, `/disclaimer` | `web_Pages` + `buildCmsPageMetadata` | **Partial (CMS override)** | Static branding copy renders until matching CMS page is seeded/published via `/admin/website/pages` |
| `/[locale]/products` & `/[locale]/products/[slug]` | `crm_Products` (`show_on_website`, `website_images`, `brochure_key`, `composition`, `dosage_form`, `strength`, `pack_size`, `shelf_life`) | **CMS-backed** | Filter/button labels in component |
| `/[locale]/contact` | `web_SiteSettings` + published `crm_Products` dropdown + `PublicEnquiryForm` | **CMS-backed** | Form field labels stay bilingual English defaults |
| `/[locale]/blog` & `/[locale]/blog/[slug]` | `web_BlogPosts` | **CMS-backed** | Supports authorized `?preview=1` + sanitized HTML rendering (`sanitizeCmsHtml`) |
| `/[locale]/approvals` | `web_Approvals` | **CMS-backed** | Empty state when no approvals published |
| `/[locale]/lp/[slug]` | `web_LandingPages` | **CMS-backed** | Dedicated landing page builder |
| FAQs | `web_Faqs` (`is_published`, `page_slug`, `order`) | **CMS-backed** | Managed under `/admin/website/faqs` |

## Security & Lifecycle Controls Hardened in Phase 10
1. **Rich-text HTML & URL sanitization** (`lib/cms/sanitize.ts` using `sanitize-html`):
   - Wired into `upsertPage` (`actions/cms/pages.ts`) and `upsertPost` (`actions/cms/posts.ts`).
   - Blocks `<script>`, `<iframe>`, `on*` event attributes, and `javascript:`/`vbscript:`/`data:` URLs.
2. **Authorized-only Preview**:
   - Both `/[locale]/[slug]?preview=1` and `/[locale]/blog/[slug]?preview=1` require an **active** session user with role `admin` or `manager`.
   - Deactivated accounts (`active === false`) are rejected in both server actions and page routes.
3. **Full Edit → Preview → Publish → Unpublish → Delete Lifecycle**:
   - Added `deletePage` (`actions/cms/pages.ts`), `getPostBySlugForPreview` and `deletePost` (`actions/cms/posts.ts`).
   - Publish, unpublish, and delete immediately revalidate `/en/...`, `/hi/...`, `/[locale]/(site)` layout, and `/sitemap.xml` without redeploy.
4. **Idempotent Content Preservation**:
   - `seedInitialWebsitePages()` creates missing CMS pages strictly as `DRAFT` without overwriting existing records or branding.
