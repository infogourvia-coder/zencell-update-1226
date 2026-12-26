"use server";

import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import {
  buildWaMeUrl,
  DEFAULT_WA_TEMPLATES,
  isWhatsAppCloudApiConfigured,
  renderWhatsAppTemplate,
  sendWhatsAppCloudApiMessage,
  WA_EVENTS,
  WA_LOCALES,
  type WaEvent,
  type WaLocale,
} from "@/lib/whatsapp";
import { STAFF_DEPARTMENTS } from "@/lib/staff";
import {
  deriveExecutionStatus,
  EXECUTION_STATUS_LABELS,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
} from "@/lib/orders/workflow";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";
import {
  createTaskUpdateLinkInternal,
  generateTaskUpdateLink,
} from "@/actions/crm/orders/staff-links";

const templateSchema = z.object({
  department: z.enum(STAFF_DEPARTMENTS).optional().nullable(),
  event: z.enum(WA_EVENTS),
  locale: z.enum(WA_LOCALES),
  body: z.string().trim().min(5, "Template text is required").max(2500),
});

export async function getWhatsAppTemplates() {
  try {
    const db = prismadb as any;
    if (!db.crm_WhatsAppTemplates?.findMany) return [];
    return await db.crm_WhatsAppTemplates.findMany({
      orderBy: [{ event: "asc" }, { locale: "asc" }],
    });
  } catch {
    return [];
  }
}

export async function upsertWhatsAppTemplate(raw: z.input<typeof templateSchema>) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = templateSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid template" };
  }
  const d = parsed.data;

  try {
    const db = prismadb as any;
    const existing = await db.crm_WhatsAppTemplates.findFirst({
      where: {
        department: d.department ?? null,
        event: d.event,
        locale: d.locale,
      },
      select: { id: true },
    });

    if (existing) {
      await db.crm_WhatsAppTemplates.update({
        where: { id: existing.id },
        data: { body: d.body, is_active: true, updatedBy: actor.id },
      });
    } else {
      await db.crm_WhatsAppTemplates.create({
        data: {
          department: d.department ?? null,
          event: d.event,
          locale: d.locale,
          body: d.body,
          is_active: true,
          updatedBy: actor.id,
        },
      });
    }

    revalidateOrderWorkflowPaths();
    return { ok: true };
  } catch (err) {
    console.error("[UPSERT_WA_TEMPLATE]", err);
    return { error: "Failed to save template." };
  }
}

async function resolveTemplateBody(
  department: string | null,
  event: WaEvent,
  locale: WaLocale
): Promise<string> {
  try {
    const db = prismadb as any;
    if (db.crm_WhatsAppTemplates?.findFirst) {
      if (department) {
        const deptTpl = await db.crm_WhatsAppTemplates.findFirst({
          where: { department, event, locale, is_active: true },
          select: { body: true },
        });
        if (deptTpl?.body) return deptTpl.body;
      }
      const globalTpl = await db.crm_WhatsAppTemplates.findFirst({
        where: { department: null, event, locale, is_active: true },
        select: { body: true },
      });
      if (globalTpl?.body) return globalTpl.body;
    }
  } catch {
    // Fall through to built-in default template
  }
  return DEFAULT_WA_TEMPLATES[event][locale] ?? DEFAULT_WA_TEMPLATES[event].en;
}

function getInstructionsForStage(stage: string, locale: WaLocale, custom?: string | null): string {
  if (custom && custom.trim()) return custom.trim();
  const entry = STAGE_INSTRUCTIONS[stage];
  if (!entry) return "Complete the assigned work and update status in CRM.";
  return entry[locale] ?? entry.en;
}

function sanitizeLocale(locale?: string | null): WaLocale {
  if (locale === "hi") return "hi";
  if (locale === "hinglish") return "hinglish";
  return "en";
}

/**
 * Server-internal automatic WhatsApp task notifier with idempotency protection.
 * Generates a personalized branded Zencell Healthcare message and adds it to Messages Queue.
 * NEVER falsely marks a wa.me link as SENT.
 */
export async function autoQueueWhatsAppForTask(params: {
  taskId: string;
  event: WaEvent;
  actorId: string | null;
  recipientUserId?: string | null;
  locale?: WaLocale;
  reason?: string | null;
  includeUpdateLink?: boolean;
  idempotencyKey?: string | null;
  tx?: any;
}): Promise<{ ok: true; id: string; wa_url: string; duplicate?: boolean } | { ok: false; error: string }> {
  const db = params.tx ?? (prismadb as any);
  if (!db.crm_WhatsAppQueue?.create) {
    return { ok: false, error: "WhatsApp queue table unavailable." };
  }

  const locale = sanitizeLocale(params.locale);

  try {
    // Idempotency check prevents duplicate notifications on repeated triggers
    if (params.idempotencyKey && db.crm_WhatsAppQueue.findUnique) {
      const existing = await db.crm_WhatsAppQueue.findUnique({
        where: { idempotency_key: params.idempotencyKey },
        select: { id: true, wa_url: true },
      });
      if (existing) {
        return { ok: true, id: existing.id, wa_url: existing.wa_url, duplicate: true };
      }
    }

    const task = await db.crm_OrderTasks.findUnique({
      where: { id: params.taskId },
      select: {
        id: true,
        task_code: true,
        orderId: true,
        stage: true,
        department: true,
        title: true,
        instructions: true,
        product_summary: true,
        quantity: true,
        unit: true,
        due_at: true,
        status: true,
        execution_status: true,
        order: { select: { order_number: true } },
        batch: { select: { batch_number: true } },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            whatsapp_number: true,
            whatsapp_consent: true,
            department: true,
          },
        },
      },
    });
    if (!task) return { ok: false, error: "Task not found" };

    let recipient = task.assignee;
    if (params.recipientUserId && params.recipientUserId !== task.assignee?.id && db.users?.findUnique) {
      recipient = await db.users.findUnique({
        where: { id: params.recipientUserId },
        select: {
          id: true,
          name: true,
          email: true,
          whatsapp_number: true,
          whatsapp_consent: true,
          department: true,
        },
      });
    }

    if (!recipient?.whatsapp_number) {
      return { ok: false, error: "Recipient has no WhatsApp number configured." };
    }
    if (!recipient.whatsapp_consent) {
      return { ok: false, error: "Recipient has not recorded consent for WhatsApp work messages." };
    }

    let linkUrl = "";
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.zencellhealthcare.com").replace(/\/$/, "");
    if (params.includeUpdateLink !== false) {
      const linkLocale = locale === "hi" ? "hi" : "en";
      const linkRes = await createTaskUpdateLinkInternal(task.id, params.actorId, linkLocale, db);
      if (linkRes.ok) {
        linkUrl = linkRes.url;
      } else {
        linkUrl = `${baseUrl}/${linkLocale}/crm/orders/${task.orderId}`;
      }
    } else {
      linkUrl = `${baseUrl}/en/crm/orders/${task.orderId}`;
    }

    const template = await resolveTemplateBody(
      task.department ?? recipient.department,
      params.event,
      locale
    );

    const execStatus = deriveExecutionStatus(task);
    const taskCode = task.task_code || `TSK-${String(task.id).slice(0, 8).toUpperCase()}`;

    const messageText = renderWhatsAppTemplate(template, {
      name: recipient.name || recipient.email || "Team",
      task_code: taskCode,
      order_no: task.order?.order_number,
      product: task.product_summary || "-",
      batch: task.batch?.batch_number || "-",
      department: task.department,
      task_title: task.title || STAGE_LABELS[task.stage] || task.stage,
      instructions: getInstructionsForStage(task.stage, locale, task.instructions),
      qty: task.quantity != null ? `${Number(task.quantity)}${task.unit ? ` ${task.unit}` : ""}` : "-",
      stage: STAGE_LABELS[task.stage] ?? task.stage,
      due: task.due_at ? new Date(task.due_at).toLocaleString("en-IN") : "-",
      status: EXECUTION_STATUS_LABELS[execStatus] ?? execStatus,
      reason: params.reason || "-",
      link: linkUrl,
    });

    const waUrl = buildWaMeUrl(recipient.whatsapp_number, messageText);
    if (!waUrl) return { ok: false, error: "Could not build WhatsApp link for recipient number." };

    const senderId = params.actorId || recipient.id;
    const item = await db.crm_WhatsAppQueue.create({
      data: {
        idempotency_key: params.idempotencyKey ?? undefined,
        delivery_mode: isWhatsAppCloudApiConfigured() ? "CLOUD_API" : "CLICK_TO_SEND",
        sender_user_id: senderId,
        recipient_user_id: recipient.id,
        recipient_name: recipient.name || recipient.email,
        recipient_phone: recipient.whatsapp_number,
        orderId: task.orderId,
        order_number: task.order?.order_number ?? null,
        taskId: task.id,
        task_code: taskCode,
        event: params.event,
        locale,
        message_text: messageText,
        wa_url: waUrl,
        status: "QUEUED",
        queued_by: params.actorId,
        queued_at: new Date(),
      },
      select: { id: true, wa_url: true },
    });

    return { ok: true, id: item.id, wa_url: item.wa_url };
  } catch (err: any) {
    console.error("[AUTO_QUEUE_WA_TASK]", err);
    return { ok: false, error: err?.message || "Failed to queue WhatsApp message." };
  }
}

/**
 * Queues a personalized click-to-send WhatsApp message for the assignee of a task.
 * Strictly shop-floor safe: NO prices, NO customer name/contact details.
 */
export async function queueWhatsAppForTask(raw: {
  taskId: string;
  event: WaEvent;
  locale?: WaLocale;
  includeUpdateLink?: boolean;
  reason?: string | null;
}) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const locale = sanitizeLocale(raw.locale);

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      select: {
        id: true,
        task_code: true,
        orderId: true,
        stage: true,
        department: true,
        title: true,
        instructions: true,
        product_summary: true,
        quantity: true,
        unit: true,
        due_at: true,
        status: true,
        execution_status: true,
        order: { select: { order_number: true } },
        batch: { select: { batch_number: true } },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            whatsapp_number: true,
            whatsapp_consent: true,
            department: true,
          },
        },
      },
    });
    if (!task) return { error: "Task not found" };
    if (!task.assignee?.whatsapp_number) {
      return { error: "Assigned staff member has no WhatsApp number configured." };
    }
    if (!task.assignee.whatsapp_consent) {
      return { error: "Staff member has not recorded consent for WhatsApp work messages." };
    }

    let linkUrl = "";
    if (raw.includeUpdateLink !== false) {
      const linkRes = await generateTaskUpdateLink(task.id);
      if (linkRes?.ok && linkRes.url) linkUrl = linkRes.url;
    }

    const template = await resolveTemplateBody(
      task.department ?? task.assignee.department,
      raw.event,
      locale
    );

    const execStatus = deriveExecutionStatus(task);
    const taskCode = task.task_code || `TSK-${String(task.id).slice(0, 8).toUpperCase()}`;

    const messageText = renderWhatsAppTemplate(template, {
      name: task.assignee.name || task.assignee.email,
      task_code: taskCode,
      order_no: task.order?.order_number,
      product: task.product_summary || "-",
      batch: task.batch?.batch_number || "-",
      department: task.department,
      task_title: task.title || STAGE_LABELS[task.stage] || task.stage,
      instructions: getInstructionsForStage(task.stage, locale, task.instructions),
      qty: task.quantity != null ? `${Number(task.quantity)}${task.unit ? ` ${task.unit}` : ""}` : "-",
      stage: STAGE_LABELS[task.stage] ?? task.stage,
      due: task.due_at ? new Date(task.due_at).toLocaleString("en-IN") : "-",
      status: EXECUTION_STATUS_LABELS[execStatus] ?? execStatus,
      reason: raw.reason || "-",
      link: linkUrl,
    });

    const waUrl = buildWaMeUrl(task.assignee.whatsapp_number, messageText);
    if (!waUrl) return { error: "Could not build WhatsApp link for recipient number." };

    const item = await db.crm_WhatsAppQueue.create({
      data: {
        sender_user_id: actor.id,
        recipient_user_id: task.assignee.id,
        recipient_name: task.assignee.name || task.assignee.email,
        recipient_phone: task.assignee.whatsapp_number,
        orderId: task.orderId,
        order_number: task.order?.order_number ?? null,
        taskId: task.id,
        task_code: taskCode,
        event: raw.event,
        locale,
        message_text: messageText,
        wa_url: waUrl,
        status: "QUEUED",
        queued_by: actor.id,
        queued_at: new Date(),
      },
      select: { id: true, wa_url: true, status: true, message_text: true },
    });

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, data: item };
  } catch (err) {
    console.error("[QUEUE_WA_TASK]", err);
    return { error: "Failed to queue WhatsApp message." };
  }
}

export async function getMyWhatsAppQueue() {
  const actor = await requireAuthenticated();
  const isPrivileged = actor.role === "admin" || actor.role === "manager";

  try {
    const db = prismadb as any;
    if (!db.crm_WhatsAppQueue?.findMany) {
      return { data: [], migrationRequired: true as const, cloudApiConfigured: isWhatsAppCloudApiConfigured() };
    }
    const rows = await db.crm_WhatsAppQueue.findMany({
      where: isPrivileged ? {} : { sender_user_id: actor.id },
      orderBy: [{ status: "asc" }, { queued_at: "desc" }],
      take: 150,
    });
    return {
      data: rows,
      migrationRequired: false as const,
      cloudApiConfigured: isWhatsAppCloudApiConfigured(),
    };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: [], migrationRequired: true as const, cloudApiConfigured: isWhatsAppCloudApiConfigured() };
    }
    console.error("[GET_MY_WHATSAPP_QUEUE]", err);
    throw err;
  }
}

export async function markWhatsAppQueueOpened(queueId: string) {
  const actor = await requireAuthenticated();
  try {
    const db = prismadb as any;
    const item = await db.crm_WhatsAppQueue.findUnique({ where: { id: queueId } });
    if (!item) return { error: "Queue item not found" };
    if (item.sender_user_id !== actor.id && actor.role !== "admin" && actor.role !== "manager") {
      return { error: "Forbidden" };
    }

    await db.crm_WhatsAppQueue.update({
      where: { id: queueId },
      data: {
        status: item.status === "MARKED_SENT" || item.status === "SENT" || item.status === "DELIVERED"
          ? item.status
          : "OPENED",
        opened_by: actor.id,
        opened_at: new Date(),
      },
    });
    revalidateOrderWorkflowPaths(item.orderId);
    return { ok: true };
  } catch (err) {
    console.error("[MARK_WA_OPENED]", err);
    return { error: "Failed to log open event." };
  }
}

export async function markWhatsAppQueueSent(queueId: string) {
  const actor = await requireAuthenticated();
  try {
    const db = prismadb as any;
    const item = await db.crm_WhatsAppQueue.findUnique({ where: { id: queueId } });
    if (!item) return { error: "Queue item not found" };
    if (item.sender_user_id !== actor.id && actor.role !== "admin" && actor.role !== "manager") {
      return { error: "Forbidden" };
    }

    await db.crm_WhatsAppQueue.update({
      where: { id: queueId },
      data: {
        status: "MARKED_SENT",
        marked_sent_by: actor.id,
        marked_sent_at: new Date(),
      },
    });
    revalidateOrderWorkflowPaths(item.orderId);
    return { ok: true };
  } catch (err) {
    console.error("[MARK_WA_SENT]", err);
    return { error: "Failed to mark message as sent." };
  }
}

/**
 * Retries a FAILED WhatsApp queue message without creating any duplicate task record.
 */
export async function retryWhatsAppQueueItem(queueId: string) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const item = await db.crm_WhatsAppQueue.findUnique({ where: { id: queueId } });
    if (!item) return { error: "Queue item not found" };

    // If Cloud API is configured, attempt authenticated send
    if (isWhatsAppCloudApiConfigured()) {
      const sendRes = await sendWhatsAppCloudApiMessage({
        toPhone: item.recipient_phone,
        body: item.message_text,
      });

      const nextAttempts = (item.attempts ?? 0) + 1;
      if (sendRes.sent) {
        await db.crm_WhatsAppQueue.update({
          where: { id: queueId },
          data: {
            status: "SENT",
            delivery_mode: "CLOUD_API",
            provider_message_id: sendRes.providerMessageId,
            provider_status: sendRes.status,
            attempts: nextAttempts,
            last_error: null,
            failed_at: null,
            next_retry_at: null,
          },
        });
        revalidateOrderWorkflowPaths(item.orderId);
        return { ok: true, mode: "CLOUD_API", status: "SENT", providerMessageId: sendRes.providerMessageId };
      }

      await db.crm_WhatsAppQueue.update({
        where: { id: queueId },
        data: {
          status: "FAILED",
          attempts: nextAttempts,
          last_error: sendRes.error,
          failed_at: new Date(),
          next_retry_at: new Date(Date.now() + Math.min(nextAttempts * 5, 60) * 60 * 1000),
        },
      });
      revalidateOrderWorkflowPaths(item.orderId);
      return { error: sendRes.error };
    }

    // Click-to-send fallback: re-queue cleanly without touching any task record
    await db.crm_WhatsAppQueue.update({
      where: { id: queueId },
      data: {
        status: "QUEUED",
        delivery_mode: "CLICK_TO_SEND",
        attempts: (item.attempts ?? 0) + 1,
        last_error: null,
        failed_at: null,
        queued_by: actor.id,
        queued_at: new Date(),
      },
    });
    revalidateOrderWorkflowPaths(item.orderId);
    return { ok: true, mode: "CLICK_TO_SEND", status: "QUEUED" };
  } catch (err) {
    console.error("[RETRY_WA_ITEM]", err);
    return { error: "Failed to retry WhatsApp message." };
  }
}

/**
 * Escalates an overdue task into the manager's click-to-send WhatsApp queue.
 */
export async function escalateOverdueTaskToManager(
  taskId: string,
  locale: WaLocale = "en"
) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        task_code: true,
        orderId: true,
        stage: true,
        department: true,
        title: true,
        product_summary: true,
        quantity: true,
        unit: true,
        due_at: true,
        status: true,
        execution_status: true,
        order: { select: { order_number: true } },
        batch: { select: { batch_number: true } },
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            reports_to: true,
          },
        },
      },
    });
    if (!task) return { error: "Task not found" };

    const managerId = task.assignee?.reports_to || actor.id;
    const manager = await db.users.findUnique({
      where: { id: managerId },
      select: {
        id: true,
        name: true,
        email: true,
        whatsapp_number: true,
        whatsapp_consent: true,
        department: true,
      },
    });
    if (!manager?.whatsapp_number) {
      return { error: "Manager has no WhatsApp number configured." };
    }
    if (!manager.whatsapp_consent) {
      return { error: "Manager has not recorded consent for WhatsApp work messages." };
    }

    const loc = sanitizeLocale(locale);
    const template = await resolveTemplateBody(
      manager.department ?? task.department ?? null,
      "delay",
      loc
    );

    const taskCode = task.task_code || `TSK-${String(task.id).slice(0, 8).toUpperCase()}`;
    const messageText = renderWhatsAppTemplate(template, {
      name: manager.name || manager.email,
      task_code: taskCode,
      order_no: task.order?.order_number,
      product: task.product_summary || "-",
      batch: task.batch?.batch_number || "-",
      department: task.department,
      task_title: task.title || STAGE_LABELS[task.stage] || task.stage,
      qty: task.quantity != null ? `${Number(task.quantity)}${task.unit ? ` ${task.unit}` : ""}` : "-",
      stage: STAGE_LABELS[task.stage] ?? task.stage,
      due: task.due_at ? new Date(task.due_at).toLocaleString("en-IN") : "-",
      status: EXECUTION_STATUS_LABELS[deriveExecutionStatus(task)],
      link: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/en/crm/orders/${task.orderId}`,
    });

    const waUrl = buildWaMeUrl(manager.whatsapp_number, messageText);
    if (!waUrl) return { error: "Could not build WhatsApp link for manager number." };

    const item = await db.crm_WhatsAppQueue.create({
      data: {
        sender_user_id: manager.id,
        recipient_user_id: manager.id,
        recipient_name: manager.name || manager.email,
        recipient_phone: manager.whatsapp_number,
        orderId: task.orderId,
        order_number: task.order?.order_number ?? null,
        taskId: task.id,
        task_code: taskCode,
        event: "delay",
        locale: loc,
        message_text: messageText,
        wa_url: waUrl,
        status: "QUEUED",
        queued_by: actor.id,
        queued_at: new Date(),
      },
      select: { id: true, wa_url: true, status: true },
    });

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, data: item };
  } catch (err) {
    console.error("[ESCALATE_OVERDUE_TASK]", err);
    return { error: "Failed to escalate overdue task." };
  }
}
