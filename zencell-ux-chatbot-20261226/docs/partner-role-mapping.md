# Partner / Business-Category Role Mapping (Phase 6)

## Purpose
Document how current CRM enquiry/business categories map to operational views, and record HM/ARI assumptions. This is a **documentation + view-layer** note only; no schema or role-enum changes were made.

## Existing role model (unchanged)
- `AppRole` enum (Prisma): `admin`, `manager`, `user` (`prisma/schema.prisma`).
- `Users.role` defaults to `user` for new self-signups; privileged roles are assigned by admins.
- AuthZ helpers (`lib/authz.ts`) gate write/admin actions by role; CRM read access is generally authenticated-user scoped with ownership filters for non-admin/manager users on enquiries.

**No new roles were added.** HM and ARI are **not** user roles.

## Business category mapping

| Business category | Current system representation | Notes |
|---|---|---|
| PCD Franchise | `crm_Enquiries.type = PCD_FRANCHISE` (`EnquiryType`) | Mapped. Enquiries view supports `?type=PCD_FRANCHISE`. |
| Third-Party Manufacturing / Brand Owner | `crm_Enquiries.type = BRAND_OWNER` | Mapped. Label in UI: "Brand Owner / Third-Party". |
| Export | `crm_Enquiries.type = EXPORT` | Mapped. |
| HM (Hospital / Institutional) | **No dedicated type/field/role** | **Assumption (pending owner confirmation):** HM refers to hospital/institutional business. Treated as a business-category view label only. No routing/ownership/permission is assigned. |
| ARI | **No dedicated type/field/role** | **Assumption (pending owner confirmation):** ARI definition/ownership not confirmed in codebase or schema. Treated as a business-category view label only. |

## What was implemented (Phase 6)
- CRM navigation: added **Orders & Manufacturing** and **Partner Operations** under existing CRM menu.
- ` /crm/partners`: business-category cards for PCD, Third-Party Manufacturing, Export, HM, ARI. HM/ARI explicitly marked "pending owner confirmation". Shows enquiry counts by type (from existing `getEnquiries()`) and links to filtered enquiries/accounts/products/contracts.
- `/crm/orders`: operational scaffold. Shows "no order records exist yet" (no order/batch model in schema) plus planned stage legend (Order Confirmed → Delivered) marked as Phase 7 migration. Surfaces existing context: active product count and recent enquiries by type.
- `/crm/enquiries`: accepts `searchParams.type` / `searchParams.source` and passes initial filters to `EnquiriesView` for deep links from Partner Operations.
- CRM overview/dashboard: non-invasive links to the new views.

## Assumptions / constraints
- No live DB was used for verification.
- No Prisma schema change; no new enums; no new role permissions.
- Existing `AppRole` and enquiry types remain the source of truth.
- HM/ARI are displayed as **business categories pending owner confirmation**, not as roles, owners, or workflow states.
- Order/manufacturing tracking (RM/PM/QC/dispatch records) is **not** modeled; the Orders page is a scaffold with explicit Phase 7 note.

## Recommended future approach (when confirmed)
1. **Confirm definitions first:** get owner confirmation for HM and ARI meaning, ownership, and workflow.
2. **Model as data, not roles (preferred):** add a confirmed business-category/channel field (enum or lookup table) on Account/Lead/Enquiry as needed; avoid overloading `AppRole` with business segments.
3. **Permissions:** if HM/ARI need restricted visibility, use explicit policy/assignment (team/territory/owner) rather than hard-coded role names; keep admin/manager/user semantics intact.
4. **Orders/Manufacturing (Phase 7):** add dedicated models (Order, OrderLine/Batch, MaterialStatus, QC record, Dispatch) with relations to Account/Enquiry/Product; migrate stage legend into real status enums only after workflow confirmation.
5. **Migration safety:** additive Prisma migration, backfill defaults, preserve existing enquiry records, and add tests for authz + filters before enabling write flows.
