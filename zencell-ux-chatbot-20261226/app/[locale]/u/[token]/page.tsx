import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { prismadb } from "@/lib/prisma";
import { getSession } from "@/lib/auth-server";
import { hashStaffUpdateToken, isStaffLinkUsable } from "@/lib/staff-links";
import {
  canUserApproveTask,
  canUserHoldOrRejectTask,
  deriveApprovalStatus,
  deriveExecutionStatus,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
} from "@/lib/orders/workflow";
import { StaffUpdateClient } from "./StaffUpdateClient";

export const metadata: Metadata = {
  title: "Task Action | ZenCell Healthcare",
  robots: { index: false, follow: false },
};

export default async function StaffTaskUpdatePage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  const lang = locale === "hi" ? "hi" : "en";

  if (!token || token.length < 20) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm w-full rounded-xl border bg-white p-6 text-center space-y-4 shadow-sm">
          <Image
            src="/zencell-logo.png"
            alt="Zencell Healthcare"
            width={160}
            height={48}
            className="mx-auto h-10 w-auto object-contain"
          />
          <p className="text-sm font-medium text-slate-700">
            This task link is invalid or expired.
          </p>
          <Link
            href={`/${lang}/login`}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0B1F3A] px-4 text-sm font-semibold text-white"
          >
            Sign in to Zencell CRM
          </Link>
        </div>
      </main>
    );
  }

  let link: any = null;
  let session: any = null;
  try {
    const db = prismadb as any;
    const tokenHash = hashStaffUpdateToken(token);
    const [foundLink, sess] = await Promise.all([
      db.crm_TaskUpdateLinks.findUnique({
        where: { token_hash: tokenHash },
        select: {
          id: true,
          expires_at: true,
          revoked_at: true,
          task: {
            select: {
              id: true,
              task_code: true,
              title: true,
              instructions: true,
              stage: true,
              department: true,
              product_summary: true,
              quantity: true,
              unit: true,
              status: true,
              execution_status: true,
              approval_status: true,
              assigned_to: true,
              approver_id: true,
              approval_remarks: true,
              rejection_reason: true,
              hold_reason: true,
              completion_notes: true,
              due_at: true,
              // Explicitly NO customer name, prices, or commercial data.
              order: { select: { id: true, order_number: true } },
              batch: { select: { batch_number: true } },
              comments: {
                orderBy: { createdAt: "desc" },
                take: 10,
                select: { id: true, author_name: true, body: true, file_name: true, createdAt: true },
              },
            },
          },
        },
      }),
      getSession().catch(() => null),
    ]);
    link = foundLink;
    session = sess;
  } catch {
    link = null;
  }

  const usable = isStaffLinkUsable(link, link?.task?.status, new Date(), {
    allowReadClosed: true,
  });

  if (!usable.ok || !link?.task) {
    const reason = usable.ok ? "not_found" : usable.reason;
    const msg =
      reason === "expired"
        ? lang === "hi"
          ? "यह सुरक्षित लिंक समाप्त हो चुका है। कृपया CRM में लॉगिन करें।"
          : "This secure link has expired. Please sign in to continue."
        : reason === "revoked"
        ? lang === "hi"
          ? "यह लिंक रद्द कर दिया गया है।"
          : "This link has been revoked."
        : lang === "hi"
        ? "लिंक मान्य नहीं है।"
        : "This task link is invalid.";

    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm w-full rounded-xl border bg-white p-6 text-center space-y-4 shadow-sm">
          <Image
            src="/zencell-logo.png"
            alt="Zencell Healthcare"
            width={160}
            height={48}
            className="mx-auto h-10 w-auto object-contain"
          />
          <p className="text-sm font-medium text-slate-800">{msg}</p>
          <Link
            href={`/${lang}/login`}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0B1F3A] px-4 text-sm font-semibold text-white"
          >
            {lang === "hi" ? "CRM में लॉगिन करें" : "Sign in to Zencell CRM"}
          </Link>
        </div>
      </main>
    );
  }

  const t = link.task;
  let canApprove = false;
  let canRejectOrHold = false;
  if (session?.user?.id) {
    const dbUser = await prismadb.users
      .findUnique({
        where: { id: session.user.id },
        select: { id: true, role: true, department: true, active: true },
      })
      .catch(() => null);
    if (dbUser) {
      canApprove = canUserApproveTask(dbUser, t).allowed;
      canRejectOrHold = canUserHoldOrRejectTask(dbUser, t).allowed;
    }
  }

  const stageInstructions = STAGE_INSTRUCTIONS[t.stage] ?? {
    en: t.instructions || "Complete this manufacturing stage and update CRM.",
    hi: t.instructions || "यह चरण पूरा करें और CRM में अपडेट करें।",
    hinglish: t.instructions || "Is stage ko complete karke CRM mein update karein.",
  };

  return (
    <StaffUpdateClient
      token={token}
      initialLang={lang}
      taskCode={t.task_code || `TSK-${String(t.id).slice(0, 8).toUpperCase()}`}
      taskTitle={t.title || STAGE_LABELS[t.stage] || t.stage}
      instructionsByLang={{
        en: t.instructions || stageInstructions.en,
        hi: stageInstructions.hi,
        hinglish: stageInstructions.hinglish,
      }}
      orderNumber={t.order?.order_number || "Order"}
      batchNumber={t.batch?.batch_number || null}
      stageLabel={STAGE_LABELS[t.stage] ?? t.stage}
      stageCode={t.stage}
      department={t.department}
      productSummary={t.product_summary || null}
      quantityLabel={
        t.quantity != null ? `${Number(t.quantity)}${t.unit ? ` ${t.unit}` : ""}` : null
      }
      initialExecutionStatus={deriveExecutionStatus(t)}
      initialApprovalStatus={deriveApprovalStatus(t)}
      approvalRemarks={t.approval_remarks || null}
      rejectionReason={t.rejection_reason || null}
      holdReason={t.hold_reason || null}
      completionNotes={t.completion_notes || null}
      dueAt={t.due_at ? new Date(t.due_at).toISOString() : null}
      canApprove={canApprove}
      canRejectOrHold={canRejectOrHold}
      initialComments={(t.comments || []).map((c: any) => ({
        id: c.id,
        authorName: c.author_name || "Staff",
        body: c.body,
        fileName: c.file_name || null,
        createdAt: new Date(c.createdAt).toISOString(),
      }))}
    />
  );
}
