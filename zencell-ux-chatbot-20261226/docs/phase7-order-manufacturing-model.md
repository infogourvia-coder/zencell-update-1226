# Phase 7 — Order / Manufacturing / Partner model (code-prepared, no live DB migration)

## Scope
Additive Prisma schema extensions and minimal CRM scaffolding for partners, orders, manufacturing batches/stage progress, and dispatch tracking. **No live DB was touched. No Prisma migration was applied.**

## Mapping (code -> planned DB)
- `crm_Partners` (`crm_Partners` table): channel/partner master. `type` uses `crm_PartnerType`.
- `crm_Orders` (`crm_Orders`): order header; links to account, partner, manufacturer account, source enquiry, assignee.
- `crm_OrderItems` (`crm_OrderItems`): line items (product optional FK + snapshot name/SKU/qty/unit).
- `crm_OrderStageHistory` (`crm_OrderStageHistory`): append-only status/stage transitions (order-level).
- `crm_ManufacturingBatches` (`crm_ManufacturingBatches`): batch per order/product with qty and QC/mfg/exp fields.
- `crm_BatchStageProgress` (`crm_BatchStageProgress`): per-batch stage progress; **independent RM/PM rows** via `material_kind` and unique `[batchId, stage, material_kind]`.
- `crm_Dispatches` / `crm_DispatchItems` (`crm_Dispatches`, `crm_DispatchItems`): dispatch header + lines (optional batch link).

## Partner / order association
- Partner may optionally link to an existing `crm_Accounts` row (`crm_Partners.accountId`).
- Order may link to `crm_Accounts` as the customer (`accountId`, relation `OrderAccount`) and/or as manufacturer (`manufacturer_account_id`, relation `OrderManufacturer`).
- Order may link to `crm_Partners` (`partnerId`) and to originating `crm_Enquiries` (`source_enquiry_id`).
- Existing `crm_Accounts`, `crm_Products`, `crm_Enquiries`, `Users` models were only extended with reverse relation fields (additive).

## HM / ARI (unconfirmed)
`HM` and `ARI` are included only as `crm_PartnerType` classification values for future use. They are **business-category placeholders pending owner confirmation**; no business logic, permissions, or workflows are keyed to them.

## RM / PM handling
RM and PM are tracked independently using `crm_MaterialKind` (`RM`, `PM`). `crm_BatchStageProgress` enforces uniqueness on `(batchId, stage, material_kind)` so RM and PM progress rows do not collide for the same stage.

## Status / history
- Order lifecycle: `crm_OrderStatus` on `crm_Orders`.
- Stage model: `crm_ManufacturingStage` (includes ORDER_CONFIRMED..DELIVERED).
- Progress state: `crm_StageStatus` (NOT_STARTED/IN_PROGRESS/READY/COMPLETED/ON_HOLD/DELAYED/SKIPPED).
- `crm_OrderStageHistory` records stage/status changes with timestamp, optional actor, notes, and optional material kind.

## QC / dispatch
- Batch-level QC captured by `crm_ManufacturingBatches.qc_status` and QC stage rows in batch progress/history.
- Dispatch captured by `crm_Dispatches` + `crm_DispatchItems`; order status supports `READY_FOR_DISPATCH` / `PARTIALLY_DISPATCHED` / `DELIVERED`.

## Migration / backup / rollback notes
- Draft SQL: `docs/migrations/20261221193000_phase7_orders_manufacturing.sql` (REVIEW ONLY, NOT APPLIED).
- Before any apply in dev/staging: take full DB backup + verify restore path; run in a transaction where possible; review enum/type naming against existing conventions.
- Apply only after owner review/approval in development environment first. Never apply to live DB without backup and explicit approval.
- Rollback strategy (dev only, after review): drop Phase 7 tables in dependency order, then drop Phase 7 enum types; restore backup if any doubt. Do not run destructive rollback on live data.
- Prisma client generation may be required after approved migration (`prisma generate`); no generate/migrate was executed as part of this phase.

## Explicit confirmation
**No live DB migration was applied. No `prisma migrate`, `db push`, `db execute`, or reset command was run.**
