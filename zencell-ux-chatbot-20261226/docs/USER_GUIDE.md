# ZenCell ERP & CRM — User Guide

> **Quality Notice:** This software supports records and controls. It is not by itself GMP, Schedule M, or electronic-signature validation. Your QA team must validate workflows and enter approved specifications and formulations directly in the app.

## 1. End-to-End Workflow

```text
Website Inquiry (/contact)
  → Qualified Lead (/crm/leads)
  → Opportunity & Sales Pipeline (/crm/pipeline)
  → Quotation with Revisions & PDF (/crm/quotations)
  → Confirmed Sales Order (/crm/orders)
  → Production Plan & Scaled BOM Snapshot (/erp/planning)
  → RM/PM Shortage Review & FEFO Reservation (/erp/planning)
  → Purchase Requisition → Approval → PO → Partial GRN (/erp/procurement)
  → Incoming QC Review (QC Dept only → APPROVED) (/erp/procurement)
  → Material Requisition → Partial Issue → Return / Reconciliation (/erp/batches)
  → Manufacturing Batch & In-Process Checks (/erp/batches)
  → QC Inspection & Deviations/CAPA (/erp/quality)
  → QA Batch Disposition (RELEASED by QA Dept only) (/erp/quality)
  → Packing Batch & PM Lot Links (/erp/dispatch)
  → Finished Goods Ledger Receipt (RELEASED only) (/erp/dispatch)
  → Partial Dispatch → Delivery & Bidirectional Trace (/erp/dispatch)
  → Live Operations Dashboard & Safe Exports (/reports/operations)
```

---

## 2. Tab-by-Tab Guide

Every major screen also includes a built-in **Help** button in the top bar summarizing the same information.

### CRM & Sales
| Tab | Route | Purpose | Who Uses It | Next Step |
|---|---|---|---|---|
| Enquiries | `/crm/enquiries` | Capture and review website/channel enquiries with duplicate visibility. | Sales, Managers, Admin | Convert to Lead |
| Leads | `/crm/leads` | Qualify prospects and track follow-ups. | Sales | Convert to Opportunity |
| Customers | `/crm/customers` | Accounts with Customer status (no duplicate table). | Sales, Accounts | Create Quotation / Order |
| Sales Pipeline | `/crm/pipeline` | Board + list view; on mobile use the **Move stage** menu. Mandatory reason on Lost/Cancelled. | Sales, Managers | Convert to Quotation |
| Quotations | `/crm/quotations` | Revisions, taxes (`Decimal`), PDF export, locked once Accepted. | Sales, Managers | Convert to Sales Order |
| Sales Orders | `/crm/orders` | Existing `crm_Orders` workflow from confirmation to delivery. | Sales, Production, QA, Dispatch | Create Production Plan |
| Follow-ups | `/crm/follow-ups` | Unified due follow-ups across CRM records and tasks. | Sales, Managers | Complete outreach |
| Department Tasks | `/crm/tasks` | Mobile-friendly Accept / Done / Problem updates per department. | All Departments | Hand off to next stage |

### Manufacturing, Inventory, Quality & Dispatch
| Tab | Route | Purpose | Who Uses It | Next Step |
|---|---|---|---|---|
| Masters | `/erp/masters` | UoM (explicit conversion factors), Suppliers, RM/PM materials. | Store, Production, QA | Create Formulation |
| Formulations / BOM | `/erp/formulations` | Versioned RM/PM formulas; Approved versions are read-only (QA approval only). | Production, QA | Create Production Plan |
| Material Stock & Lots | `/erp/inventory` | Append-only stock ledger; row-locked issues; CSV/XLSX opening stock import (always `QC_PENDING`). | RM/PM Store, QA, QC | Review Incoming QC |
| Production Planning | `/erp/planning` | Plan from SO or internal reason using APPROVED formulas; separate open POs from real shortages; FEFO reservations; once-per-line production orders. | Planners, Managers | Raise PR or MR |
| Procurement & Incoming QC | `/erp/procurement` | PR → Approval → PO → Partial GRN (`QC_PENDING`) → QC-only release to Available stock. | Store, Accounts, QC | Issue Lots to Batch |
| Material Issue & Batches | `/erp/batches` | Partial lot issue (blocks expired/HOLD/REJECTED/`QC_PENDING`), reconciliation (`issued = consumed + returned + wastage` or approved variance), unique global batch numbers, optional SO for internal batches, in-process checks. | Production, Store | QC & QA Disposition |
| Quality Control & QA | `/erp/quality` | Staff-entered versioned specs, inspections, deviations/CAPA, and strict QA batch disposition (`HOLD`/`RELEASED`/`REJECTED`) with immutable history. Order-level `qa_released` cannot bypass batch-level QA. | QC, QA ONLY (no admin bypass) | Packing & FG Receipt |
| Packing, FG & Dispatch | `/erp/dispatch` | Packing batches + PM lots, `RELEASED`-only FG ledger, partial dispatch (over-dispatch blocked), delivery confirmation, forward/backward traceability, formula-safe CSV/XLSX export & printable batch history (`/erp/traceability/print/[batchId]`). | Packing, Store, Dispatch, QA | Reports |

### Campaigns, CMS, Reports & Administration
| Tab | Route | Purpose | Who Uses It |
|---|---|---|---|
| Campaigns | `/campaigns` | Resend + Inngest email sequences (pause stops unsent steps; delivery status only from provider webhooks). Shows clear missing-key warnings. WhatsApp is click-to-send (`wa.me`, manually marked sent). | Sales, Managers, Admin |
| Website CMS | `/admin/website` | Pages, blog posts, FAQs, products, landing pages, media, settings. HTML & URLs sanitized; authorized-only `?preview=1`; instant revalidation on publish/unpublish. | Managers (draft), Admin (publish) |
| Operations & ERP Reports | `/reports/operations` | 15 live KPIs with business-timezone filters, currency-separated totals, drill-down links, and formula-safe CSV/XLSX export. | Management, Accounts, QA |
| Admin Config | `/admin/config` | Concurrency-safe number series (QT, SO, PO, GRN, BTH, DSP, etc.) and configurable dropdown options. | Admin |
| System Health | `/admin/health` | Live DB connection, pending migrations, and business timezone (default `Asia/Kolkata`). | Admin |

---

## 3. Role & Department Rules (Summary)
- **Active accounts only:** deactivated staff (`active = false`) are blocked across actions and previews.
- **No implicit admin bypass for quality:**
  - `qc:approve` (incoming lot approval, inspection review): **active `QC` department only**.
  - `qa:approve` (formulation approval, spec approval, deviation/CAPA closure, batch & packing disposition, QA release): **active `QA` department only**.
- **Audit trail:** every write action records user, action, entity ID, and field changes in `crm_AuditLog`.

---

## 4. Mobile Usage Tips (360px / 390px / 768px)
- Open navigation via the menu drawer button on phones and tablets.
- Tables scroll horizontally inside their container — the page itself stays within the viewport width.
- On the **Sales Pipeline** board, use the **Move stage** dropdown instead of drag-and-drop on touch screens.
- Use the **Help** button on each tab anytime you need a quick refresher on status meanings or the next handoff step.
