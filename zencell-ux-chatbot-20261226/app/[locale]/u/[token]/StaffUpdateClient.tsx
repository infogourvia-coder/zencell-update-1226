"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Hand,
  MessageSquarePlus,
  PauseCircle,
  Play,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  APPROVAL_STATUS_BADGE_CLASSES,
  APPROVAL_STATUS_LABELS,
  EXECUTION_STATUS_BADGE_CLASSES,
  EXECUTION_STATUS_LABELS,
  type TaskApprovalStatus,
  type TaskExecutionStatus,
} from "@/lib/orders/workflow";

type Lang = "en" | "hi" | "hinglish";

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    taskDetails: "Task Details",
    instructions: "Work Instructions",
    order: "Order",
    taskId: "Task ID",
    product: "Product",
    batch: "Batch",
    qty: "Quantity",
    dept: "Department",
    due: "Due Date",
    accept: "ACCEPT TASK",
    start: "START WORK",
    complete: "MARK COMPLETED",
    approve: "APPROVE",
    reject: "REJECT",
    hold: "PUT ON HOLD",
    addNote: "ADD WORK NOTE",
    uploadEvidence: "UPLOAD EVIDENCE (Photo / PDF, max 5MB)",
    notePlaceholder: "Write work note, observation, or completion remark...",
    reasonPlaceholder: "Mandatory reason required...",
    saveNote: "Save Note",
    confirmReject: "Confirm Rejection",
    confirmHold: "Confirm Hold",
    saved: "Database updated successfully!",
    pendingApprovalBanner:
      "Work marked COMPLETED. Waiting for authorized manager / QA approval.",
    approvedBanner: "This task has been APPROVED. Next workflow task is triggered automatically.",
    rejectedBanner: "This task was REJECTED. Check reason below and complete rework.",
    holdBanner: "This task is ON HOLD. Dependent stages are blocked.",
    qaLoginOnly: "QA release & final dispatch approval require signing in to Zencell CRM.",
    notesHeading: "Work Notes & Updates",
  },
  hi: {
    taskDetails: "कार्य विवरण",
    instructions: "काम के निर्देश",
    order: "ऑर्डर",
    taskId: "टास्क ID",
    product: "उत्पाद",
    batch: "बैच",
    qty: "मात्रा",
    dept: "विभाग",
    due: "समय सीमा",
    accept: "कार्य स्वीकार करें",
    start: "काम शुरू करें",
    complete: "पूर्ण चिह्नित करें",
    approve: "स्वीकृत करें",
    reject: "अस्वीकृत करें",
    hold: "होल्ड पर रखें",
    addNote: "कार्य नोट जोड़ें",
    uploadEvidence: "साक्ष्य अपलोड करें (फोटो / PDF, अधिकतम 5MB)",
    notePlaceholder: "नोट या पूरा करने का विवरण लिखें...",
    reasonPlaceholder: "कारण लिखना अनिवार्य है...",
    saveNote: "नोट सहेजें",
    confirmReject: "अस्वीकृति की पुष्टि करें",
    confirmHold: "होल्ड की पुष्टि करें",
    saved: "CRM डेटाबेस सफलतापूर्वक अपडेट हो गया!",
    pendingApprovalBanner: "कार्य पूर्ण है। अधिकृत प्रबंधक / QA स्वीकृति की प्रतीक्षा में है।",
    approvedBanner: "यह कार्य स्वीकृत (APPROVED) हो गया है। अगला कार्य स्वचालित रूप से बन गया है।",
    rejectedBanner: "यह कार्य अस्वीकृत (REJECTED) किया गया है। कारण नीचे देखें।",
    holdBanner: "यह कार्य ON HOLD पर है। आगे के चरण रुके हुए हैं।",
    qaLoginOnly: "QA रिलीज़ और अंतिम डिस्पैच स्वीकृति के लिए CRM लॉगिन आवश्यक है।",
    notesHeading: "कार्य नोट्स और अपडेट",
  },
  hinglish: {
    taskDetails: "Task Details",
    instructions: "Kya Karna Hai (Instructions)",
    order: "Order No",
    taskId: "Task ID",
    product: "Product",
    batch: "Batch",
    qty: "Quantity",
    dept: "Department",
    due: "Due Date",
    accept: "ACCEPT TASK",
    start: "START WORK",
    complete: "MARK COMPLETED",
    approve: "APPROVE",
    reject: "REJECT",
    hold: "PUT ON HOLD",
    addNote: "ADD WORK NOTE",
    uploadEvidence: "UPLOAD EVIDENCE (Photo / PDF, max 5MB)",
    notePlaceholder: "Work note ya completion details likhein...",
    reasonPlaceholder: "Reason likhna zaroori hai...",
    saveNote: "Save Note",
    confirmReject: "Confirm Rejection",
    confirmHold: "Confirm Hold",
    saved: "CRM database successfully update ho gaya!",
    pendingApprovalBanner:
      "Work COMPLETED mark ho gaya hai. Manager / QA approval ka wait hai.",
    approvedBanner: "Yeh task APPROVED ho gaya hai. Next task automatically ban chuka hai.",
    rejectedBanner: "Yeh task REJECT hua hai. Neeche reason dekh kar rework karein.",
    holdBanner: "Yeh task ON HOLD par hai. Dependent tasks blocked hain.",
    qaLoginOnly: "QA release aur final dispatch approval ke liye CRM login zaroori hai.",
    notesHeading: "Work Notes & Updates",
  },
};

type CommentItem = {
  id: string;
  authorName: string;
  body: string;
  fileName: string | null;
  createdAt: string;
};

type Props = {
  token: string;
  initialLang?: "en" | "hi";
  taskCode: string;
  taskTitle: string;
  instructionsByLang: { en: string; hi: string; hinglish: string };
  orderNumber: string;
  batchNumber: string | null;
  stageLabel: string;
  stageCode: string;
  department: string;
  productSummary: string | null;
  quantityLabel: string | null;
  initialExecutionStatus: TaskExecutionStatus;
  initialApprovalStatus: TaskApprovalStatus;
  approvalRemarks: string | null;
  rejectionReason: string | null;
  holdReason: string | null;
  completionNotes: string | null;
  dueAt: string | null;
  canApprove: boolean;
  canRejectOrHold: boolean;
  initialComments: CommentItem[];
};

export function StaffUpdateClient(props: Props) {
  const {
    token,
    initialLang = "en",
    taskCode,
    taskTitle,
    instructionsByLang,
    orderNumber,
    batchNumber,
    stageLabel,
    stageCode,
    department,
    productSummary,
    quantityLabel,
    dueAt,
    canApprove,
    canRejectOrHold,
  } = props;

  const [lang, setLang] = useState<Lang>(initialLang === "hi" ? "hi" : "hinglish");
  const [execStatus, setExecStatus] = useState<TaskExecutionStatus>(props.initialExecutionStatus);
  const [approvalStatus, setApprovalStatus] = useState<TaskApprovalStatus>(props.initialApprovalStatus);
  const [remarks, setRemarks] = useState<string | null>(props.approvalRemarks);
  const [rejectionReason, setRejectionReason] = useState<string | null>(props.rejectionReason);
  const [holdReason, setHoldReason] = useState<string | null>(props.holdReason);
  const [comments, setComments] = useState<CommentItem[]>(props.initialComments);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [panel, setPanel] = useState<"none" | "note" | "hold" | "reject">("none");
  const [noteInput, setNoteInput] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);

  const t = COPY[lang];
  const isQaStage = stageCode === "QA_RELEASE" || stageCode === "FINAL_DISPATCH_APPROVAL";
  const isApproved = approvalStatus === "APPROVED";

  const sendAction = async (
    action: "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "NOTE" | "ON_HOLD" | "APPROVED" | "REJECTED",
    extraNote?: string
  ) => {
    const trimmed = (extraNote ?? noteInput).trim();
    if ((action === "ON_HOLD" || action === "REJECTED") && !trimmed) {
      setFeedback({ type: "err", text: t.reasonPlaceholder });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("action", action);
      if (trimmed) fd.append("note", trimmed);
      if (photo) fd.append("photo", photo);

      const res = await fetch(`/api/public/u/${encodeURIComponent(token)}`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setFeedback({ type: "err", text: data?.error || "Could not update task." });
        return;
      }

      if (data.execution_status) setExecStatus(data.execution_status);
      if (data.approval_status) setApprovalStatus(data.approval_status);
      if (action === "APPROVED" && trimmed) setRemarks(trimmed);
      if (action === "REJECTED") setRejectionReason(trimmed);
      if (action === "ON_HOLD") setHoldReason(trimmed);
      if (action === "NOTE" && (trimmed || photo)) {
        setComments((prev) => [
          {
            id: `local-${Date.now()}`,
            authorName: "You",
            body: trimmed || `Uploaded evidence: ${photo?.name}`,
            fileName: photo?.name ?? null,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setNoteInput("");
      setPhoto(null);
      setPanel("none");
      setFeedback({ type: "ok", text: t.saved });
    } catch {
      setFeedback({ type: "err", text: "Network error. Update was not saved." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-5 text-slate-900 sm:px-4">
      <div className="mx-auto max-w-lg space-y-4">
        {/* Branded Zencell Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <Image
              src="/zencell-logo.png"
              alt="Zencell Healthcare"
              width={140}
              height={42}
              className="h-9 w-auto object-contain"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
                Zencell Healthcare
              </p>
              <p className="text-xs font-medium text-slate-600">
                Manufacturing Operations System
              </p>
            </div>
          </div>

          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            {(["en", "hinglish", "hi"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-md px-2.5 py-1 ${
                  lang === l ? "bg-[#0B1F3A] text-white" : "text-slate-600"
                }`}
              >
                {l === "en" ? "EN" : l === "hi" ? "हिं" : "Hinglish"}
              </button>
            ))}
          </div>
        </header>

        {/* Top Task Identity Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-xs font-semibold text-slate-500">
                {t.taskId}: <span className="text-slate-900">{taskCode}</span>
              </p>
              <h1 className="mt-1 text-xl font-bold text-[#0B1F3A]">{stageLabel}</h1>
              <p className="text-sm text-slate-600">{taskTitle}</p>
            </div>
            <span className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
              {department}
            </span>
          </div>

          {/* Dual Status Badges */}
          <div className="flex flex-wrap gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                EXECUTION_STATUS_BADGE_CLASSES[execStatus] ?? ""
              }`}
            >
              Work: {EXECUTION_STATUS_LABELS[execStatus] ?? execStatus}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                APPROVAL_STATUS_BADGE_CLASSES[approvalStatus] ?? ""
              }`}
            >
              Approval: {APPROVAL_STATUS_LABELS[approvalStatus] ?? approvalStatus}
            </span>
          </div>

          {/* Key Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
            <div>
              <p className="text-slate-500">{t.order}</p>
              <p className="font-semibold text-slate-900">{orderNumber}</p>
            </div>
            <div>
              <p className="text-slate-500">{t.dept}</p>
              <p className="font-semibold text-slate-900">{department}</p>
            </div>
            {productSummary ? (
              <div className="col-span-2">
                <p className="text-slate-500">{t.product}</p>
                <p className="font-semibold text-slate-900">{productSummary}</p>
              </div>
            ) : null}
            {batchNumber ? (
              <div>
                <p className="text-slate-500">{t.batch}</p>
                <p className="font-semibold text-slate-900">{batchNumber}</p>
              </div>
            ) : null}
            {quantityLabel ? (
              <div>
                <p className="text-slate-500">{t.qty}</p>
                <p className="font-semibold text-slate-900">{quantityLabel}</p>
              </div>
            ) : null}
            {dueAt ? (
              <div className="col-span-2">
                <p className="text-slate-500">{t.due}</p>
                <p className="font-semibold text-slate-900">
                  {new Date(dueAt).toLocaleString("en-IN")}
                </p>
              </div>
            ) : null}
          </div>

          {/* Task Details / Instructions */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-blue-900">
              {t.instructions}
            </p>
            <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
              {instructionsByLang[lang]}
            </p>
          </div>

          {/* Status Banners */}
          {isApproved ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
              <p>{t.approvedBanner}</p>
              {remarks ? <p className="mt-1 text-xs font-normal">Remarks: {remarks}</p> : null}
            </div>
          ) : null}
          {!isApproved && execStatus === "COMPLETED" && approvalStatus === "PENDING" ? (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm font-medium text-indigo-900">
              {t.pendingApprovalBanner}
            </div>
          ) : null}
          {approvalStatus === "REJECTED" ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-900">
              <p>{t.rejectedBanner}</p>
              {rejectionReason ? <p className="mt-1 text-xs font-normal">Reason: {rejectionReason}</p> : null}
            </div>
          ) : null}
          {approvalStatus === "ON_HOLD" ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">
              <p>{t.holdBanner}</p>
              {holdReason ? <p className="mt-1 text-xs font-normal">Reason: {holdReason}</p> : null}
            </div>
          ) : null}

          {feedback ? (
            <div
              role="alert"
              className={`rounded-lg border px-3 py-2.5 text-sm font-medium ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          {isQaStage && !canApprove ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {t.qaLoginOnly}
            </div>
          ) : null}

          {/* Primary Action Buttons */}
          {!isApproved ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy || execStatus === "ACCEPTED" || execStatus === "COMPLETED"}
                  onClick={() => sendAction("ACCEPTED")}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] bg-white px-3 text-sm font-bold text-[#0B1F3A] disabled:opacity-40"
                >
                  <Hand className="h-4 w-4" />
                  {t.accept}
                </button>
                <button
                  type="button"
                  disabled={busy || execStatus === "IN_PROGRESS" || execStatus === "COMPLETED"}
                  onClick={() => sendAction("IN_PROGRESS")}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-2 border-amber-500 bg-amber-50 px-3 text-sm font-bold text-amber-900 disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  {t.start}
                </button>
              </div>

              {!isQaStage ? (
                <button
                  type="button"
                  disabled={busy || execStatus === "COMPLETED" || approvalStatus === "ON_HOLD"}
                  onClick={() => sendAction("COMPLETED")}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-base font-bold text-white shadow-sm disabled:opacity-40"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  {t.complete}
                </button>
              ) : null}

              {/* Authorized Approver Controls ONLY */}
              {(canApprove || canRejectOrHold) ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
                    Authorized Approver Decision
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {canApprove ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendAction("APPROVED", noteInput || "Approved")}
                        className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-bold text-white disabled:opacity-50"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        {t.approve}
                      </button>
                    ) : null}
                    {canRejectOrHold ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setPanel(panel === "reject" ? "none" : "reject")}
                        className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 text-sm font-bold text-white disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        {t.reject}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPanel(panel === "hold" ? "none" : "hold")}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-bold text-white disabled:opacity-50"
                >
                  <PauseCircle className="h-4 w-4" />
                  {t.hold}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPanel(panel === "note" ? "none" : "note")}
                  className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 disabled:opacity-50"
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  {t.addNote}
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700">
                <Camera className="h-4 w-4" />
                <span className="truncate">{photo ? photo.name : t.uploadEvidence}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                />
              </label>

              {panel !== "none" ? (
                <div className="space-y-2 rounded-lg border border-slate-300 bg-slate-50 p-3">
                  <textarea
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={panel === "note" ? t.notePlaceholder : t.reasonPlaceholder}
                    className="w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm"
                  />
                  {panel === "note" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendAction("NOTE")}
                      className="min-h-[44px] w-full rounded-lg bg-[#0B1F3A] px-4 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {t.saveNote}
                    </button>
                  ) : panel === "hold" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendAction("ON_HOLD")}
                      className="min-h-[44px] w-full rounded-lg bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <AlertTriangle className="mr-1 inline h-4 w-4" />
                      {t.confirmHold}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendAction("REJECTED")}
                      className="min-h-[44px] w-full rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {t.confirmReject}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Work Notes Feed */}
        {comments.length > 0 ? (
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              {t.notesHeading}
            </h2>
            <ul className="space-y-2">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">{c.authorName}</span>
                    <span>{new Date(c.createdAt).toLocaleString("en-IN")}</span>
                  </div>
                  <p className="mt-1 text-slate-800 whitespace-pre-wrap">{c.body}</p>
                  {c.fileName ? (
                    <p className="mt-1 text-[11px] text-blue-700">Attachment: {c.fileName}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
