import type { StaffDepartment } from "@/lib/staff";

/**
 * Full 17-stage MARG-like pharmaceutical manufacturing workflow.
 * Preserves legacy `QC` stage compatibility for Phase 7–14 orders.
 */
export const ORDER_WORKFLOW_STAGES = [
  "ORDER_CONFIRMED",
  "PRODUCTION_PLANNING",
  "RM_PROCUREMENT",
  "PM_PROCUREMENT",
  "INCOMING_QC",
  "RM_STOCK_APPROVAL",
  "PM_STOCK_APPROVAL",
  "MATERIAL_ISSUE",
  "MANUFACTURING",
  "IN_PROCESS_QC",
  "QC",
  "FINISHED_PRODUCT_QC",
  "QA_RELEASE",
  "PACKING",
  "FINISHED_GOODS",
  "FINAL_DISPATCH_APPROVAL",
  "DISPATCH",
  "DELIVERED",
] as const;

/**
 * The canonical 17 ordered stages displayed in the Kanban pipeline & timeline.
 */
export const PIPELINE_STAGES_17 = [
  "ORDER_CONFIRMED",
  "PRODUCTION_PLANNING",
  "RM_PROCUREMENT",
  "PM_PROCUREMENT",
  "INCOMING_QC",
  "RM_STOCK_APPROVAL",
  "PM_STOCK_APPROVAL",
  "MATERIAL_ISSUE",
  "MANUFACTURING",
  "IN_PROCESS_QC",
  "FINISHED_PRODUCT_QC",
  "QA_RELEASE",
  "PACKING",
  "FINISHED_GOODS",
  "FINAL_DISPATCH_APPROVAL",
  "DISPATCH",
  "DELIVERED",
] as const;

export type WorkflowStage = (typeof ORDER_WORKFLOW_STAGES)[number];

/** Legacy single-status dimension preserved for backwards compatibility. */
export type OrderTaskStatus = "NEW" | "ACCEPTED" | "IN_PROGRESS" | "BLOCKED" | "DONE";

/** Phase 15 Dimension A: Task execution status (what the employee is doing). */
export const TASK_EXECUTION_STATUSES = [
  "ASSIGNED",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "BLOCKED",
] as const;
export type TaskExecutionStatus = (typeof TASK_EXECUTION_STATUSES)[number];

/** Phase 15 Dimension B: Task approval status (manager / dept approver decision). */
export const TASK_APPROVAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ON_HOLD",
] as const;
export type TaskApprovalStatus = (typeof TASK_APPROVAL_STATUSES)[number];

export const STAGE_LABELS: Record<string, string> = {
  ORDER_CONFIRMED: "Sales Order Confirmed",
  PRODUCTION_PLANNING: "Production Planning",
  RM_PROCUREMENT: "RM Procurement / Availability",
  RM_READY: "RM Ready",
  PM_PROCUREMENT: "PM Procurement / Availability",
  PM_READY: "PM Ready",
  INCOMING_QC: "Incoming Material QC",
  RM_STOCK_APPROVAL: "RM Stock Approval",
  PM_STOCK_APPROVAL: "PM Stock Approval",
  MATERIAL_ISSUE: "Material Issue",
  MANUFACTURING: "Manufacturing / Production",
  IN_PROCESS_QC: "In-process QC",
  QC: "Quality Control (QC)",
  FINISHED_PRODUCT_QC: "Finished Product QC",
  QA_RELEASE: "QA Review & Batch Release",
  PACKING: "Packing",
  FINISHED_GOODS: "Finished Goods Entry",
  FINAL_DISPATCH_APPROVAL: "Final Dispatch Approval",
  DISPATCH: "Dispatch",
  DELIVERED: "Order Delivered / Closed",
};

/** Clear, actionable work instructions so shop-floor staff know exactly what to do. */
export const STAGE_INSTRUCTIONS: Record<string, { en: string; hi: string; hinglish: string }> = {
  ORDER_CONFIRMED: {
    en: "Verify PO/order number, product SKU, ordered quantity, pack size, and target dispatch date. Confirm order to trigger Production Planning.",
    hi: "PO/ऑर्डर नंबर, उत्पाद SKU, मात्रा, पैक साइज और लक्षित डिस्पैच तारीख की जांच करें। प्रोडक्शन प्लानिंग शुरू करने के लिए ऑर्डर कन्फर्म करें।",
    hinglish: "PO/Order number, product SKU, quantity, pack size aur target dispatch date verify karein. Production Planning start karne ke liye order confirm karein.",
  },
  PRODUCTION_PLANNING: {
    en: "Verify approved BOM/formulation, plan batch number(s) and batch size, calculate RM & PM requirements, and release parallel procurement tasks.",
    hi: "स्वीकृत BOM/फ़ॉर्मूलेशन की जांच करें, बैच नंबर व साइज तय करें, RM व PM की आवश्यकता निकालें और समानांतर खरीद कार्य जारी करें।",
    hinglish: "Approved BOM/formulation verify karein, batch number aur batch size plan karein, RM aur PM requirement check karke procurement start karein.",
  },
  RM_PROCUREMENT: {
    en: "Check raw material (API & excipients) stock and lot availability. Raise PO / receive GRN if short. Record supplier lot details and submit for Incoming QC.",
    hi: "कच्चे माल (RM) के स्टॉक और लॉट की उपलब्धता जांचें। कमी होने पर PO/GRN करें। सप्लायर लॉट विवरण दर्ज करें और इनकमिंग QC के लिए भेजें।",
    hinglish: "Raw Material (API & excipients) stock aur lot availability check karein. Kami ho to PO/GRN karein, supplier lot details CRM mein update karein.",
  },
  PM_PROCUREMENT: {
    en: "Check packing material (foils, cartons, labels, bottles, artwork) stock. Arrange missing PM, verify artwork version, and submit for Incoming QC.",
    hi: "पैकिंग सामग्री (फॉइल, कार्टन, लेबल, बोतल, आर्टवर्क) का स्टॉक जांचें। कमी पूरी करें, आर्टवर्क वर्जन जांचें और इनकमिंग QC के लिए भेजें।",
    hinglish: "Packing Material (foils, cartons, labels, bottles, artwork) stock check karein. Missing PM arrange karein aur artwork verify karke submit karein.",
  },
  INCOMING_QC: {
    en: "Sample and inspect received RM and PM lots against approved specifications & COA. Mark APPROVED to release stock, or ON HOLD if any test fails.",
    hi: "प्राप्त RM और PM लॉट का सैंपल लेकर विनिर्देश व COA के अनुसार जांच करें। पास होने पर APPROVED या फेल होने पर ON HOLD करें।",
    hinglish: "Received RM aur PM lots ka sampling aur testing specification & COA ke against karein. Pass hone par approve karein, fail hone par HOLD karein.",
  },
  RM_STOCK_APPROVAL: {
    en: "Confirm Incoming QC passed for all required raw material lots and approve RM lots for usable production stock.",
    hi: "सभी आवश्यक कच्चे माल लॉट का इनकमिंग QC पास होने की पुष्टि करें और उन्हें उत्पादन स्टॉक के लिए स्वीकृत करें।",
    hinglish: "Confirm karein ki sabhi required RM lots Incoming QC pass hain aur production ke liye usable stock mein approve karein.",
  },
  PM_STOCK_APPROVAL: {
    en: "Confirm Incoming QC passed for all required packing material lots, labels and artwork, and approve PM lots for usable stock.",
    hi: "सभी आवश्यक पैकिंग सामग्री लॉट, लेबल और आर्टवर्क का इनकमिंग QC पास होने की पुष्टि करें और उन्हें स्वीकृत करें।",
    hinglish: "Confirm karein ki sabhi required PM lots, labels aur artwork Incoming QC pass hain aur usable stock mein approve karein.",
  },
  MATERIAL_ISSUE: {
    en: "Issue approved RM and PM lots against the Batch Manufacturing Record (BMR) using FEFO. Verify weighed quantities and double-check batch numbers.",
    hi: "BMR के अनुसार स्वीकृत RM और PM लॉट FEFO से जारी करें। तौली गई मात्रा और बैच नंबर की दोबारा जांच करें।",
    hinglish: "Approved RM aur PM lots BMR ke against FEFO basis par issue karein. Weighed quantities aur batch numbers double-check karein.",
  },
  MANUFACTURING: {
    en: "Verify approved RM and PM availability and BMR readiness. Record actual production start time, line checks, process parameters, and yield.",
    hi: "स्वीकृत RM और PM उपलब्धता व BMR तैयारी जांचें। उत्पादन शुरू होने का वास्तविक समय, प्रोसेस पैरामीटर और यील्ड दर्ज करें।",
    hinglish: "Approved RM aur PM availability verify karein. Batch manufacturing record check karein. Production start hone par actual start time aur details CRM mein update karein.",
  },
  IN_PROCESS_QC: {
    en: "Perform in-process quality checks (weight variation, hardness, disintegration, fill volume, etc.) and upload test notes. Put batch ON HOLD on any deviation.",
    hi: "उत्पादन के दौरान गुणवत्ता जांच (वजन, कठोरता, डिसइंटीग्रेशन आदि) करें और नोट्स दर्ज करें। किसी विचलन पर बैच ON HOLD करें।",
    hinglish: "In-process quality checks perform karein (weight, hardness, fill volume, DT etc.) aur test readings CRM mein update karein. Deviation par HOLD karein.",
  },
  QC: {
    en: "Run complete QC analysis against specification. Record results and put order/batch ON HOLD if any parameter fails.",
    hi: "विनिर्देश के अनुसार पूरी QC जांच करें। परिणाम दर्ज करें और फेल होने पर ऑर्डर/बैच को ON HOLD करें।",
    hinglish: "Approved specification ke against complete QC testing karein. Pass hone par submit karein, fail hone par HOLD karein.",
  },
  FINISHED_PRODUCT_QC: {
    en: "Complete finished product analytical testing, COA verification, and stability sample retention. Submit results for QA Review & Batch Release.",
    hi: "तैयार उत्पाद की पूर्ण जांच, COA सत्यापन और रिटेंशन सैंपल पूरा करें। परिणाम QA समीक्षा और बैच रिलीज़ के लिए भेजें।",
    hinglish: "Finished product analytical testing, COA verification aur control sample retention complete karein. QA Review ke liye submit karein.",
  },
  QA_RELEASE: {
    en: "Authorized QA ONLY: Review BMR, material reconciliation, deviations/CAPAs, and QC COA. Approve release to permit packing/FG/dispatch, or place ON HOLD.",
    hi: "केवल अधिकृत QA: BMR, सामग्री मिलान, विचलन/CAPA और QC COA की समीक्षा करें। पैकिंग/FG/डिस्पैच हेतु रिलीज़ करें या ON HOLD करें।",
    hinglish: "Authorized QA ONLY: BMR, material reconciliation, deviations aur QC COA review karein. Sab verified hone par batch release karein ya HOLD karein.",
  },
  PACKING: {
    en: "Verify QA clearance, pack size, printed artwork, batch no., MFG/EXP date, and MRP. Complete packing reconciliation and submit for FG Entry.",
    hi: "QA स्वीकृति, पैक साइज, आर्टवर्क, बैच नंबर, MFG/EXP तारीख और MRP जांचें। पैकिंग मिलान पूरा करें और FG एंट्री के लिए भेजें।",
    hinglish: "QA release, pack size, artwork, batch no., MFG/EXP date aur MRP verify karein. Packing reconciliation complete karke FG entry ke liye submit karein.",
  },
  FINISHED_GOODS: {
    en: "Receive only QA-released packed goods into Finished Goods warehouse. Record exact shipper/box count, batch number, and storage location.",
    hi: "केवल QA-रिलीज़ पैक्ड माल को फिनिश्ड गुड्स गोदाम में लें। शिपर/बॉक्स की सही संख्या, बैच नंबर और लोकेशन दर्ज करें।",
    hinglish: "Sirf QA-released packed stock ko Finished Goods warehouse mein receive karein. Exact box count, batch number aur rack location update karein.",
  },
  FINAL_DISPATCH_APPROVAL: {
    en: "Authorized QA/Manager check: confirm batch is QA RELEASED, invoice & COA are attached, and quantities match the customer order before dispatch.",
    hi: "पुष्टि करें कि बैच QA RELEASED है, इनवॉइस व COA संलग्न हैं, और मात्रा ऑर्डर से मेल खाती है। फिर डिस्पैच की अंतिम स्वीकृति दें।",
    hinglish: "Final dispatch check: confirm karein batch QA RELEASED hai, invoice aur COA ready hain, aur quantity order se match karti hai.",
  },
  DISPATCH: {
    en: "Pick allocated QA-released batch stock, pack with invoice/LR/COA, record transporter, tracking number, and dispatch date in CRM.",
    hi: "आवंटित QA-रिलीज़ स्टॉक पिक करें, इनवॉइस/LR/COA के साथ भेजें, ट्रांसपोर्टर, ट्रैकिंग नंबर और डिस्पैच तारीख CRM में दर्ज करें।",
    hinglish: "QA-released stock pick karein, invoice/LR/COA attach karein, transporter, tracking number aur dispatch date CRM mein update karein.",
  },
  DELIVERED: {
    en: "Confirm delivery receipt/POD from customer and close the order cleanly.",
    hi: "ग्राहक से डिलीवरी रसीद/POD की पुष्टि करें और ऑर्डर बंद करें।",
    hinglish: "Customer se delivery confirmation / POD receive karke order close karein.",
  },
};

export const PROGRESS_BAR_STEPS = [
  { key: "PO", label: "Order & Plan", stages: ["ORDER_CONFIRMED", "PRODUCTION_PLANNING"] },
  {
    key: "RM_PM",
    label: "RM/PM & IQC",
    stages: ["RM_PROCUREMENT", "RM_READY", "PM_PROCUREMENT", "PM_READY", "INCOMING_QC", "RM_STOCK_APPROVAL", "PM_STOCK_APPROVAL"],
  },
  { key: "ISSUE", label: "Issue & Mfg", stages: ["MATERIAL_ISSUE", "MANUFACTURING"] },
  { key: "QC", label: "QC & IPC", stages: ["IN_PROCESS_QC", "QC", "FINISHED_PRODUCT_QC"] },
  { key: "QA", label: "QA Release", stages: ["QA_RELEASE"] },
  { key: "PACK", label: "Pack & FG", stages: ["PACKING", "FINISHED_GOODS"] },
  { key: "DISPATCH", label: "Dispatch", stages: ["FINAL_DISPATCH_APPROVAL", "DISPATCH", "DELIVERED"] },
] as const;

export const TASK_STATUS_LABELS: Record<OrderTaskStatus, string> = {
  NEW: "Assigned",
  ACCEPTED: "Accepted",
  IN_PROGRESS: "In Progress",
  BLOCKED: "Blocked / Hold",
  DONE: "Completed",
};

export const TASK_STATUS_BADGE_CLASSES: Record<OrderTaskStatus, string> = {
  NEW: "bg-slate-100 text-slate-800 border-slate-300",
  ACCEPTED: "bg-blue-100 text-blue-800 border-blue-300",
  IN_PROGRESS: "bg-amber-100 text-amber-800 border-amber-300",
  BLOCKED: "bg-red-100 text-red-800 border-red-300",
  DONE: "bg-emerald-100 text-emerald-800 border-emerald-300",
};

export const EXECUTION_STATUS_LABELS: Record<TaskExecutionStatus, string> = {
  ASSIGNED: "Assigned",
  ACCEPTED: "Accepted",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  BLOCKED: "Blocked",
};

export const EXECUTION_STATUS_BADGE_CLASSES: Record<TaskExecutionStatus, string> = {
  ASSIGNED: "bg-slate-100 text-slate-800 border-slate-300",
  ACCEPTED: "bg-blue-100 text-blue-800 border-blue-300",
  IN_PROGRESS: "bg-amber-100 text-amber-800 border-amber-300",
  COMPLETED: "bg-indigo-100 text-indigo-800 border-indigo-300",
  BLOCKED: "bg-red-100 text-red-800 border-red-300",
};

export const APPROVAL_STATUS_LABELS: Record<TaskApprovalStatus, string> = {
  PENDING: "Pending Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  ON_HOLD: "On Hold",
};

export const APPROVAL_STATUS_BADGE_CLASSES: Record<TaskApprovalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-300",
  ON_HOLD: "bg-red-100 text-red-800 border-red-300",
};

export type DefaultWorkflowRule = {
  stage: WorkflowStage;
  department: StaffDepartment;
  due_hours: number;
  parallel_group: string | null;
  sort_order: number;
  material_kind: "RM" | "PM" | null;
};

/**
 * Full 17-stage MARG-like workflow rules.
 * - RM_PROCUREMENT & PM_PROCUREMENT run in parallel (sort 20, group "RM_PM")
 * - RM_STOCK_APPROVAL & PM_STOCK_APPROVAL run in parallel (sort 40, group "STOCK_APPROVAL")
 * - Manufacturing cannot start until BOTH RM & PM stock approvals + Material Issue are APPROVED.
 * - Dispatch cannot happen until QA_RELEASE & FINAL_DISPATCH_APPROVAL are APPROVED.
 */
export const FULL_17_STAGE_WORKFLOW_RULES: DefaultWorkflowRule[] = [
  { stage: "PRODUCTION_PLANNING", department: "PRODUCTION", due_hours: 12, parallel_group: null, sort_order: 10, material_kind: null },
  { stage: "RM_PROCUREMENT", department: "RM", due_hours: 48, parallel_group: "RM_PM", sort_order: 20, material_kind: "RM" },
  { stage: "PM_PROCUREMENT", department: "PM", due_hours: 48, parallel_group: "RM_PM", sort_order: 20, material_kind: "PM" },
  { stage: "INCOMING_QC", department: "QC", due_hours: 24, parallel_group: null, sort_order: 30, material_kind: null },
  { stage: "RM_STOCK_APPROVAL", department: "RM", due_hours: 12, parallel_group: "STOCK_APPROVAL", sort_order: 40, material_kind: "RM" },
  { stage: "PM_STOCK_APPROVAL", department: "PM", due_hours: 12, parallel_group: "STOCK_APPROVAL", sort_order: 40, material_kind: "PM" },
  { stage: "MATERIAL_ISSUE", department: "RM", due_hours: 12, parallel_group: null, sort_order: 50, material_kind: null },
  { stage: "MANUFACTURING", department: "PRODUCTION", due_hours: 72, parallel_group: null, sort_order: 60, material_kind: null },
  { stage: "IN_PROCESS_QC", department: "QC", due_hours: 12, parallel_group: null, sort_order: 70, material_kind: null },
  { stage: "FINISHED_PRODUCT_QC", department: "QC", due_hours: 24, parallel_group: null, sort_order: 80, material_kind: null },
  { stage: "QA_RELEASE", department: "QA", due_hours: 12, parallel_group: null, sort_order: 90, material_kind: null },
  { stage: "PACKING", department: "PM", due_hours: 24, parallel_group: null, sort_order: 100, material_kind: null },
  { stage: "FINISHED_GOODS", department: "DISPATCH", due_hours: 12, parallel_group: null, sort_order: 110, material_kind: null },
  { stage: "FINAL_DISPATCH_APPROVAL", department: "QA", due_hours: 8, parallel_group: null, sort_order: 120, material_kind: null },
  { stage: "DISPATCH", department: "DISPATCH", due_hours: 24, parallel_group: null, sort_order: 130, material_kind: null },
  { stage: "DELIVERED", department: "DISPATCH", due_hours: 48, parallel_group: null, sort_order: 140, material_kind: null },
];

/**
 * Legacy 6-stage rule table retained ONLY for backwards compatibility with Phase 7 tests
 * that assert the compact RM_PM → MANUFACTURING → QC → QA_RELEASE → DISPATCH sequence.
 */
export const DEFAULT_WORKFLOW_RULES: DefaultWorkflowRule[] = [
  { stage: "RM_PROCUREMENT", department: "RM", due_hours: 48, parallel_group: "RM_PM", sort_order: 10, material_kind: "RM" },
  { stage: "PM_PROCUREMENT", department: "PM", due_hours: 48, parallel_group: "RM_PM", sort_order: 10, material_kind: "PM" },
  { stage: "MANUFACTURING", department: "PRODUCTION", due_hours: 72, parallel_group: null, sort_order: 20, material_kind: null },
  { stage: "QC", department: "QC", due_hours: 24, parallel_group: null, sort_order: 30, material_kind: null },
  { stage: "QA_RELEASE", department: "QA", due_hours: 12, parallel_group: null, sort_order: 40, material_kind: null },
  { stage: "DISPATCH", department: "DISPATCH", due_hours: 24, parallel_group: null, sort_order: 50, material_kind: null },
];

/** Maps legacy Phase 7–14 task status to dual Phase 15 dimensions. */
export function deriveExecutionStatus(task: {
  execution_status?: string | null;
  status?: string | null;
}): TaskExecutionStatus {
  if (
    task.execution_status &&
    (TASK_EXECUTION_STATUSES as readonly string[]).includes(task.execution_status)
  ) {
    return task.execution_status as TaskExecutionStatus;
  }
  switch (task.status) {
    case "ACCEPTED":
      return "ACCEPTED";
    case "IN_PROGRESS":
      return "IN_PROGRESS";
    case "BLOCKED":
      return "BLOCKED";
    case "DONE":
      return "COMPLETED";
    default:
      return "ASSIGNED";
  }
}

export function deriveApprovalStatus(task: {
  approval_status?: string | null;
  status?: string | null;
}): TaskApprovalStatus {
  if (
    task.approval_status &&
    (TASK_APPROVAL_STATUSES as readonly string[]).includes(task.approval_status)
  ) {
    return task.approval_status as TaskApprovalStatus;
  }
  switch (task.status) {
    case "DONE":
      return "APPROVED";
    case "BLOCKED":
      return "ON_HOLD";
    default:
      return "PENDING";
  }
}

/** Keeps legacy `status` column synced with the dual Phase 15 status dimensions. */
export function syncLegacyTaskStatus(
  executionStatus: TaskExecutionStatus,
  approvalStatus: TaskApprovalStatus
): OrderTaskStatus {
  if (approvalStatus === "ON_HOLD" || executionStatus === "BLOCKED") return "BLOCKED";
  if (approvalStatus === "APPROVED") return "DONE";
  if (approvalStatus === "REJECTED") return "IN_PROGRESS";
  switch (executionStatus) {
    case "ACCEPTED":
      return "ACCEPTED";
    case "IN_PROGRESS":
      return "IN_PROGRESS";
    case "COMPLETED":
      return "DONE";
    default:
      return "NEW";
  }
}

export function getProgressStepIndex(
  currentStage?: string | null,
  orderStatus?: string | null
): number {
  if (orderStatus === "DELIVERED" || currentStage === "DELIVERED") return PROGRESS_BAR_STEPS.length - 1;
  if (orderStatus === "READY_FOR_DISPATCH" || orderStatus === "PARTIALLY_DISPATCHED") {
    return PROGRESS_BAR_STEPS.length - 1;
  }
  if (currentStage) {
    const idx = PROGRESS_BAR_STEPS.findIndex((s) =>
      (s.stages as readonly string[]).includes(currentStage)
    );
    if (idx >= 0) return idx;
  }
  if (orderStatus === "QC_HOLD" || orderStatus === "QC_PENDING") return 3;
  return 0;
}

export function getNextRulesAfterStage<
  T extends { stage: string; sort_order: number; parallel_group: string | null; is_active?: boolean }
>(completedStage: string, rules: T[]): T[] {
  const active = rules
    .filter((r) => r.is_active !== false)
    .sort((a, b) => a.sort_order - b.sort_order);

  const current = active.find((r) => r.stage === completedStage);
  if (!current) return [];

  const nextSortOrders = active
    .filter((r) => r.sort_order > current.sort_order)
    .map((r) => r.sort_order);

  if (nextSortOrders.length === 0) return [];
  const minNext = Math.min(...nextSortOrders);
  return active.filter((r) => r.sort_order === minNext);
}

/** Deterministic idempotency key preventing duplicate task creation on repeated clicks. */
export function buildTaskIdempotencyKey(params: {
  orderId: string;
  batchId?: string | null;
  stage: string;
  reworkOfTaskId?: string | null;
}): string {
  return [
    params.orderId,
    params.batchId || "ORDER",
    params.stage,
    params.reworkOfTaskId || "INITIAL",
  ].join(":");
}

export function isQcStage(stage: string | null | undefined): boolean {
  return (
    stage === "QC" ||
    stage === "INCOMING_QC" ||
    stage === "IN_PROCESS_QC" ||
    stage === "FINISHED_PRODUCT_QC"
  );
}

export function isQaStage(stage: string | null | undefined): boolean {
  return stage === "QA_RELEASE" || stage === "FINAL_DISPATCH_APPROVAL";
}

export function isDispatchBlocked(
  order: {
    status?: string | null;
    qa_released?: boolean | null;
  },
  batches?: ReadonlyArray<{ id?: string; batch_number?: string; qaDisposition?: string | null }> | null
): boolean {
  if (order.status === "QC_HOLD" || order.status === "CANCELLED") return true;
  if (!order.qa_released) return true;
  // Batch-level QA gate: order-level qa_released can NEVER bypass unreleased/HOLD/REJECTED batches.
  if (batches && batches.length > 0) {
    return batches.some((b) => b.qaDisposition !== "RELEASED");
  }
  return false;
}

/**
 * Strict QA release authorization: ONLY active users explicitly assigned to
 * the QA department may release an order/batch from QA. No admin/manager bypass.
 */
export function canUserReleaseQa(user: {
  role?: string | null;
  department?: string | null;
  active?: boolean | null;
}): boolean {
  if (user.active === false) return false;
  return user.department === "QA";
}

/**
 * QC hold can be placed by QC or QA department users (protective control).
 */
export function canUserPlaceQcHold(user: {
  role?: string | null;
  department?: string | null;
  active?: boolean | null;
}): boolean {
  if (user.active === false) return false;
  return user.department === "QC" || user.department === "QA";
}

/**
 * Authoritative server-side task approval permission check.
 * - Normal assigned employee (`role: "user"`) cannot approve their own task
 *   unless they belong to the explicitly authorized quality department (QC/QA).
 * - QA_RELEASE / FINAL_DISPATCH_APPROVAL strictly require active `QA` department (no bypass).
 * - QC stages require active `QC` or `QA` department (or explicit approver_id when assigned to QC/QA).
 * - Operational stages allow `admin`, `manager`, or the task's named `approver_id` (not the assignee themselves).
 */
export function canUserApproveTask(
  user: {
    id?: string | null;
    role?: string | null;
    department?: string | null;
    active?: boolean | null;
  },
  task: {
    stage: string;
    department?: string | null;
    assigned_to?: string | null;
    approver_id?: string | null;
  }
): { allowed: true } | { allowed: false; reason: string } {
  if (!user.id || user.active === false) {
    return { allowed: false, reason: "Active authorized account is required to approve tasks." };
  }

  // Strict pharmaceutical QA release control — zero admin/manager bypass
  if (isQaStage(task.stage)) {
    if (user.department !== "QA") {
      return {
        allowed: false,
        reason: "Only authorized QA department staff can approve or release this stage.",
      };
    }
    return { allowed: true };
  }

  // QC stages require QC or QA department
  if (isQcStage(task.stage)) {
    if (user.department !== "QC" && user.department !== "QA") {
      return {
        allowed: false,
        reason: "Only authorized QC or QA department staff can approve this quality check.",
      };
    }
    return { allowed: true };
  }

  // Prevent normal employee self-approval
  if (user.role !== "admin" && user.role !== "manager") {
    if (task.approver_id && task.approver_id === user.id && task.assigned_to !== user.id) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Only an authorized manager or department approver can approve this task.",
    };
  }

  // Managers/admins can approve operational stages (self-approval of assigned non-admin task prevented for managers if someone else is named approver)
  if (
    user.role === "manager" &&
    task.assigned_to &&
    task.assigned_to === user.id &&
    task.approver_id &&
    task.approver_id !== user.id
  ) {
    return {
      allowed: false,
      reason: "You cannot approve your own assigned task when another approver is designated.",
    };
  }

  return { allowed: true };
}

export function canUserHoldOrRejectTask(
  user: {
    id?: string | null;
    role?: string | null;
    department?: string | null;
    active?: boolean | null;
  },
  task: {
    stage: string;
    assigned_to?: string | null;
    approver_id?: string | null;
  }
): { allowed: true } | { allowed: false; reason: string } {
  if (!user.id || user.active === false) {
    return { allowed: false, reason: "Unauthorized" };
  }
  if (isQcStage(task.stage) || isQaStage(task.stage)) {
    if (user.department === "QC" || user.department === "QA") {
      return { allowed: true };
    }
  }
  return canUserApproveTask(user, task);
}

/**
 * Verifies whether prerequisite stages in a workflow ruleset are satisfied
 * before a target stage (especially MANUFACTURING or DISPATCH) may start.
 */
export function arePrerequisitesMet(params: {
  targetStage: string;
  rules: ReadonlyArray<{ stage: string; sort_order: number; parallel_group: string | null; is_active?: boolean }>;
  tasks: ReadonlyArray<{
    stage: string;
    approval_status?: string | null;
    status?: string | null;
    rework_of_task_id?: string | null;
  }>;
}): { met: true } | { met: false; blockingStages: string[]; reason: string } {
  const active = params.rules.filter((r) => r.is_active !== false);
  const target = active.find((r) => r.stage === params.targetStage);
  if (!target) return { met: true };

  // Any ON_HOLD task earlier in the order blocks downstream stages immediately
  const onHoldEarlier = params.tasks.filter((t) => {
    const r = active.find((rule) => rule.stage === t.stage);
    if (!r || r.sort_order >= target.sort_order) return false;
    return deriveApprovalStatus(t) === "ON_HOLD";
  });
  if (onHoldEarlier.length > 0) {
    const stages = Array.from(new Set(onHoldEarlier.map((t) => t.stage)));
    return {
      met: false,
      blockingStages: stages,
      reason: `Blocked by ON HOLD stage(s): ${stages.map((s) => STAGE_LABELS[s] ?? s).join(", ")}.`,
    };
  }

  // Check immediate preceding sort_order group
  const earlierOrders = active
    .filter((r) => r.sort_order < target.sort_order)
    .map((r) => r.sort_order);
  if (earlierOrders.length === 0) return { met: true };

  const prevOrder = Math.max(...earlierOrders);
  const prevStages = active.filter((r) => r.sort_order === prevOrder);

  const missing: string[] = [];
  for (const prev of prevStages) {
    const stageTasks = params.tasks.filter((t) => t.stage === prev.stage);
    const hasApproved = stageTasks.some((t) => deriveApprovalStatus(t) === "APPROVED");
    if (!hasApproved) {
      missing.push(prev.stage);
    }
  }

  if (missing.length > 0) {
    return {
      met: false,
      blockingStages: missing,
      reason: `Prerequisite approval pending for: ${missing.map((s) => STAGE_LABELS[s] ?? s).join(", ")}.`,
    };
  }

  return { met: true };
}

export function formatDurationInStage(since?: Date | string | null, now = new Date()): string {
  if (!since) return "—";
  const d = typeof since === "string" ? new Date(since) : since;
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export function orderStatusFromStage(stage: string): string {
  switch (stage) {
    case "PRODUCTION_PLANNING":
      return "CONFIRMED";
    case "RM_PROCUREMENT":
    case "PM_PROCUREMENT":
    case "RM_STOCK_APPROVAL":
    case "PM_STOCK_APPROVAL":
    case "MATERIAL_ISSUE":
    case "MANUFACTURING":
    case "PACKING":
    case "FINISHED_GOODS":
      return "IN_PRODUCTION";
    case "INCOMING_QC":
    case "IN_PROCESS_QC":
    case "QC":
    case "FINISHED_PRODUCT_QC":
    case "QA_RELEASE":
    case "FINAL_DISPATCH_APPROVAL":
      return "QC_PENDING";
    case "DISPATCH":
      return "READY_FOR_DISPATCH";
    case "DELIVERED":
      return "DELIVERED";
    default:
      return "CONFIRMED";
  }
}

export function getStageSortOrder(stage: string): number {
  const found = FULL_17_STAGE_WORKFLOW_RULES.find((r) => r.stage === stage);
  if (found) return found.sort_order;
  if (stage === "ORDER_CONFIRMED") return 0;
  if (stage === "QC") return 80;
  if (stage === "RM_READY" || stage === "PM_READY") return 40;
  return 999;
}
