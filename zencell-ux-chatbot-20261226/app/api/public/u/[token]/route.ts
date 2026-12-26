import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { MAX_UPLOAD_BYTES, validateUploadBuffer } from "@/lib/upload-validation";
import {
  hashStaffUpdateToken,
  isStaffLinkUsable,
  requiresLoginForTaskAction,
} from "@/lib/staff-links";
import {
  deriveApprovalStatus,
  deriveExecutionStatus,
  isQaStage,
  isQcStage,
} from "@/lib/orders/workflow";
import { runInTransaction } from "@/lib/prisma-tx";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";
import { autoQueueWhatsAppForTask } from "@/actions/crm/whatsapp-queue";

export const runtime = "nodejs";

const ALLOWED_ACTIONS = new Set([
  "ACCEPTED",
  "IN_PROGRESS",
  "BLOCKED",
  "DONE",
  "COMPLETED",
  "NOTE",
  "APPROVED",
  "REJECTED",
  "ON_HOLD",
]);

async function tryUploadTaskPhoto(file: File): Promise<{ fileKey: string | null; fileName: string }> {
  const safeName = (file.name || "evidence").replace(/[^\w.\-() ]+/g, "_").slice(0, 180);
  if (!process.env.MINIO_ENDPOINT || !process.env.MINIO_BUCKET) {
    return { fileKey: null, fileName: safeName };
  }
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { minioClient, MINIO_BUCKET } = await import("@/lib/minio");
    const ext =
      file.type === "application/pdf"
        ? "pdf"
        : file.type === "image/png"
        ? "png"
        : "jpg";
    const key = `task-updates/${randomUUID()}.${ext}`;
    await minioClient.send(
      new PutObjectCommand({
        Bucket: MINIO_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: file.type,
        ContentLength: bytes.length,
      })
    );
    return { fileKey: key, fileName: safeName };
  } catch (err) {
    console.error("[STAFF_LINK_PHOTO_UPLOAD]", err);
    return { fileKey: null, fileName: safeName };
  }
}

/**
 * POST /api/public/u/[token]
 * Updates ONE task only on explicit button press. Never runs on GET.
 * - Normal employee links support: ACCEPT, START, MARK COMPLETED (pending approval), HOLD/PROBLEM (reason required), ADD NOTE, UPLOAD EVIDENCE.
 * - APPROVE / REJECT / QA RELEASE strictly require authenticated CRM login with role/department authorization.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const rl = rateLimitOrThrow(req, "public:staff-task-update", {
    windowMs: 10 * 60 * 1000,
    max: 30,
  });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please wait and try again." },
      { status: 429 }
    );
  }

  const { token } = await params;
  if (!token || token.length < 20) {
    return NextResponse.json({ ok: false, error: "Invalid link" }, { status: 404 });
  }

  const contentType = (req.headers.get("content-type") || "").toLowerCase();
  let action = "";
  let note: string | null = null;
  let uploadedFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    let fd: FormData;
    try {
      fd = await req.formData();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid form data" }, { status: 400 });
    }
    action = String(fd.get("action") || "").trim().toUpperCase();
    const rawNote = fd.get("note");
    note = typeof rawNote === "string" && rawNote.trim() ? rawNote.trim().slice(0, 1500) : null;
    const maybeFile = fd.get("photo");
    if (maybeFile instanceof File && maybeFile.size > 0) {
      if (maybeFile.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ ok: false, error: "File exceeds 5MB limit" }, { status: 400 });
      }
      const bytes = Buffer.from(await maybeFile.arrayBuffer());
      const check = validateUploadBuffer({
        buffer: bytes,
        claimedMimeType: maybeFile.type,
        fileName: maybeFile.name,
      });
      if (!check.ok) {
        return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      }
      uploadedFile = maybeFile;
    }
  } else {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }
    action = String(body?.action || "").trim().toUpperCase();
    note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 1500) : null;
  }

  if (!ALLOWED_ACTIONS.has(action)) {
    return NextResponse.json({ ok: false, error: "Invalid action" }, { status: 400 });
  }

  try {
    const db = prismadb as any;
    const tokenHash = hashStaffUpdateToken(token);
    const link = await db.crm_TaskUpdateLinks.findUnique({
      where: { token_hash: tokenHash },
      include: {
        task: {
          include: {
            order: {
              include: { items: { select: { product_name: true, quantity: true, unit: true } } },
            },
          },
        },
      },
    });

    const isApproverAction = action === "APPROVED" || action === "REJECTED";
    const usable = isStaffLinkUsable(link, link?.task?.status, new Date(), {
      allowReadClosed: isApproverAction || action === "NOTE",
    });
    if (!usable.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            usable.reason === "closed"
              ? "This task is already completed."
              : usable.reason === "expired"
              ? "This link has expired. Please sign in to the CRM to continue."
              : usable.reason === "revoked"
              ? "This link has been revoked."
              : "Invalid link.",
        },
        { status: usable.reason === "not_found" ? 404 : 410 }
      );
    }

    const task = link.task;

    // Approval / rejection actions delegate to authenticated server actions with strict RBAC
    if (isApproverAction) {
      const { getSession } = await import("@/lib/auth-server");
      const { approveOrderTask, rejectOrderTask } = await import("@/actions/crm/orders/order-tasks");
      const session = await getSession();
      if (!session?.user?.id) {
        return NextResponse.json(
          { ok: false, error: "Please sign in to the CRM as an authorized approver." },
          { status: 401 }
        );
      }

      if (action === "APPROVED") {
        const res = await approveOrderTask({ taskId: task.id, remarks: note });
        if ((res as any)?.error) {
          return NextResponse.json({ ok: false, error: (res as any).error }, { status: 403 });
        }
        return NextResponse.json({
          ok: true,
          execution_status: "COMPLETED",
          approval_status: "APPROVED",
          nextTasksCreated: (res as any).nextTasksCreated ?? 0,
        });
      }

      if (!note) {
        return NextResponse.json(
          { ok: false, error: "Rejection reason is mandatory." },
          { status: 400 }
        );
      }
      const res = await rejectOrderTask({ taskId: task.id, reason: note });
      if ((res as any)?.error) {
        return NextResponse.json({ ok: false, error: (res as any).error }, { status: 403 });
      }
      return NextResponse.json({
        ok: true,
        execution_status: deriveExecutionStatus(task),
        approval_status: "REJECTED",
        reworkTaskCode: (res as any).reworkTaskCode,
      });
    }

    if (requiresLoginForTaskAction(task.stage, action)) {
      return NextResponse.json(
        {
          ok: false,
          error: "QA release & final dispatch approval require signing in to the CRM.",
        },
        { status: 403 }
      );
    }

    if ((action === "BLOCKED" || action === "ON_HOLD") && !note) {
      return NextResponse.json(
        { ok: false, error: "Hold / problem reason is mandatory." },
        { status: 400 }
      );
    }

    if (action === "ON_HOLD") {
      const { getSession } = await import("@/lib/auth-server");
      const { holdOrderTask } = await import("@/actions/crm/orders/order-tasks");
      const session = await getSession();
      if (session?.user?.id) {
        const res = await holdOrderTask({ taskId: task.id, reason: note! });
        if ((res as any)?.error) {
          return NextResponse.json({ ok: false, error: (res as any).error }, { status: 403 });
        }
        return NextResponse.json({
          ok: true,
          execution_status: "BLOCKED",
          approval_status: "ON_HOLD",
        });
      }
    }

    let fileKey: string | null = null;
    let fileName: string | null = null;
    if (uploadedFile) {
      const up = await tryUploadTaskPhoto(uploadedFile);
      fileKey = up.fileKey;
      fileName = up.fileName;
    }

    const now = new Date();
    const prevExec = deriveExecutionStatus(task);
    const prevApproval = deriveApprovalStatus(task);

    if (action === "NOTE") {
      if (!note && !fileName) {
        return NextResponse.json({ ok: false, error: "Note text or file is required." }, { status: 400 });
      }
      await runInTransaction(async (tx) => {
        await tx.crm_OrderTaskComments.create({
          data: {
            taskId: task.id,
            author_id: task.assigned_to ?? null,
            author_name: "Staff link",
            body: note || `Uploaded evidence: ${fileName}`,
            file_key: fileKey,
            file_name: fileName,
          },
        });
        await tx.crm_OrderTaskHistory.create({
          data: {
            taskId: task.id,
            actor_id: null,
            actor_name: "Staff link",
            action: "note_added",
            note: fileName ? `${note ? `${note} ` : ""}[file: ${fileName}]` : note,
          },
        });
        if (fileKey) {
          await tx.crm_OrderTasks.update({
            where: { id: task.id },
            data: { file_key: fileKey, file_name: fileName },
          });
        }
        await tx.crm_TaskUpdateLinks.update({
          where: { id: link.id },
          data: { last_used_at: now },
        });
      });

      revalidateOrderWorkflowPaths(task.orderId);
      return NextResponse.json({
        ok: true,
        execution_status: prevExec,
        approval_status: prevApproval,
        noteSaved: true,
      });
    }

    // Normalize employee execution actions (DONE/COMPLETED submit for approval — never auto-approve)
    const normalizedAction = action === "DONE" ? "COMPLETED" : action === "ON_HOLD" ? "BLOCKED" : action;
    const nextExec =
      normalizedAction === "ACCEPTED"
        ? "ACCEPTED"
        : normalizedAction === "IN_PROGRESS"
        ? "IN_PROGRESS"
        : normalizedAction === "BLOCKED"
        ? "BLOCKED"
        : "COMPLETED";
    const nextApproval = normalizedAction === "BLOCKED" ? "ON_HOLD" : prevApproval;
    const legacyStatus =
      normalizedAction === "COMPLETED"
        ? "DONE"
        : normalizedAction === "BLOCKED"
        ? "BLOCKED"
        : normalizedAction;

    const patch: Record<string, unknown> = {
      status: legacyStatus,
      execution_status: nextExec,
      approval_status: nextApproval,
    };
    if (normalizedAction === "IN_PROGRESS" && !task.started_at) patch.started_at = now;
    if (normalizedAction === "COMPLETED") {
      patch.completed_at = now;
      patch.blocked_reason = null;
      if (note) patch.completion_notes = note;
    }
    if (normalizedAction === "BLOCKED") {
      patch.blocked_reason = note;
      patch.hold_reason = note;
    }
    if (fileKey) {
      patch.file_key = fileKey;
      patch.file_name = fileName;
    }

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          ...patch,
          history: {
            create: {
              actor_id: null,
              actor_name: "Staff link",
              action:
                normalizedAction === "ACCEPTED"
                  ? "accepted"
                  : normalizedAction === "IN_PROGRESS"
                  ? "started"
                  : normalizedAction === "BLOCKED"
                  ? "on_hold"
                  : "submitted_for_approval",
              from_status: task.status,
              to_status: legacyStatus,
              from_execution_status: prevExec,
              to_execution_status: nextExec,
              from_approval_status: prevApproval,
              to_approval_status: nextApproval,
              note: fileName ? `${note ? `${note} ` : ""}[file: ${fileName}]` : note,
            },
          },
        },
      });

      await tx.crm_TaskUpdateLinks.update({
        where: { id: link.id },
        data: {
          last_used_at: now,
          ...(normalizedAction === "COMPLETED" ? { revoked_at: now } : {}),
        },
      });

      // QC / QA hold blocks dependent stages & dispatch automatically
      if ((isQcStage(task.stage) || isQaStage(task.stage)) && normalizedAction === "BLOCKED") {
        await tx.crm_Orders.update({
          where: { id: task.orderId },
          data: {
            status: "QC_HOLD",
            qa_released: false,
            qc_hold_reason: note || "QC problem reported via staff link",
            stage_history: {
              create: {
                batchId: task.batchId ?? null,
                taskId: task.id,
                stage: task.stage,
                status: "ON_HOLD",
                approval_status: "ON_HOLD",
                notes: note || "QC hold via staff link",
                changed_at: now,
              },
            },
          },
        });
      }
    });

    // Notify approver if completed and waiting for approval
    if (normalizedAction === "COMPLETED" && task.approver_id) {
      await autoQueueWhatsAppForTask({
        taskId: task.id,
        event: "approval_required",
        actorId: task.assigned_to ?? null,
        recipientUserId: task.approver_id,
        locale: "hinglish",
        idempotencyKey: `wa:approval_required:${task.id}:${now.toISOString().slice(0, 13)}`,
      }).catch(() => undefined);
    }

    revalidateOrderWorkflowPaths(task.orderId);
    return NextResponse.json({
      ok: true,
      status: legacyStatus,
      execution_status: nextExec,
      approval_status: nextApproval,
    });
  } catch (err) {
    console.error("[STAFF_LINK_POST]", err);
    return NextResponse.json({ ok: false, error: "Could not update task" }, { status: 500 });
  }
}
