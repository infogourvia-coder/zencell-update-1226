"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/audit-log";
import { inngest } from "@/inngest/client";
import {
  ENQUIRY_SOURCES,
  ENQUIRY_TYPES,
  makeTrackingToken,
  normalizeEmail,
  normalizeMobile,
  type EnquiryType,
} from "@/lib/enquiries";
import {
  addBusinessDays,
  ensureDefaultStages,
  findDuplicates,
  generateUniqueRefId,
  getDefaultStageName,
  resolveAssignment,
} from "@/lib/enquiries/server";
import { headObjectExists, isValidEnquiryUploadKey } from "@/lib/enquiry-uploads";
import { sendEnquiryCreatedEmails } from "@/lib/enquiry-emails";
import { describeDatabaseError, getErrorCode, isDatabaseConnectionError, isMissingSchemaError } from "@/lib/prisma-errors";

const attachmentSchema = z.object({
  fileKey: z.string().trim().min(1).max(500),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(["application/pdf", "image/jpeg", "image/png"]),
  size: z.number().int().positive().max(5 * 1024 * 1024),
});

const sourceSchema = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const upper = val.trim().toUpperCase();
  // Map generic landing-page marker to WEBSITE (valid crm_EnquirySource enum value).
  if (upper === "LANDING_PAGE" || upper === "") return "WEBSITE";
  return upper;
}, z.enum(ENQUIRY_SOURCES).default("WEBSITE"));

const baseSchema = z.object({
  type: z.enum(ENQUIRY_TYPES),
  source: sourceSchema,
  name: z.string().trim().min(1).max(200),
  firm_name: z.string().trim().max(200).optional().nullable(),
  company: z.string().trim().max(200).optional().nullable(),
  mobile: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable().or(z.literal("")),
  state: z.string().trim().max(100).optional().nullable(),
  district: z.string().trim().max(100).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  territory_wanted: z.string().trim().max(200).optional().nullable(),
  current_business: z.string().trim().max(200).optional().nullable(),
  years_experience: z.string().trim().max(50).optional().nullable(),
  drug_license_no: z.string().trim().max(100).optional().nullable(),
  gstin: z.string().trim().max(30).optional().nullable(),
  product_category: z.string().trim().max(200).optional().nullable(),
  products_interest: z.string().trim().max(5000).optional().nullable(),
  expected_monthly_qty: z.string().trim().max(100).optional().nullable(),
  packaging_needs: z.string().trim().max(2000).optional().nullable(),
  own_brand: z.boolean().optional().nullable(),
  samples_needed: z.boolean().optional().nullable(),
  timeline: z.string().trim().max(100).optional().nullable(),
  quantity: z.string().trim().max(100).optional().nullable(),
  preferred_incoterms: z.string().trim().max(50).optional().nullable(),
  preferred_port: z.string().trim().max(100).optional().nullable(),
  registration_dossier: z.boolean().optional().nullable(),
  importer_licence: z.boolean().optional().nullable(),
  message: z.string().trim().max(5000).optional().nullable(),
  utm_source: z.string().trim().max(200).optional().nullable(),
  utm_medium: z.string().trim().max(200).optional().nullable(),
  utm_campaign: z.string().trim().max(200).optional().nullable(),
  utm_term: z.string().trim().max(200).optional().nullable(),
  utm_content: z.string().trim().max(200).optional().nullable(),
  gclid: z.string().trim().max(200).optional().nullable(),
  fbclid: z.string().trim().max(200).optional().nullable(),
  landing_page: z.string().trim().max(1000).optional().nullable(),
  referrer: z.string().trim().max(1000).optional().nullable(),
  user_agent: z.string().trim().max(1000).optional().nullable(),
  idempotency_key: z.string().trim().min(8).max(128).optional().nullable(),
  locale: z.enum(["en", "hi"]).optional().default("en"),
  attachments: z.array(attachmentSchema).max(5).optional().default([]),
});

export type CreateEnquiryInput = z.infer<typeof baseSchema>;

export type PublicEnquiryResult =
  | { ok: true; refId: string; trackingToken: string; trackingUrl: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]>; statusCode?: number };

function sanitize(v?: string | null) {
  const s = (v ?? "").trim();
  return s ? s : null;
}

function formatFieldErrors(error: z.ZodError): {
  summary: string;
  fieldErrors: Record<string, string[]>;
} {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_form";
    if (!fieldErrors[key]) fieldErrors[key] = [];
    fieldErrors[key].push(issue.message);
  }
  const fields = Object.keys(fieldErrors).filter((k) => k !== "_form");
  const summary =
    fields.length > 0
      ? `Please check the following fields: ${fields.join(", ")}`
      : error.issues[0]?.message || "Please check your enquiry details and try again.";
  return { summary, fieldErrors };
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function createPublicEnquiry(
  raw: unknown,
  opts?: { appUrl?: string | null }
): Promise<PublicEnquiryResult> {
  const parsed = baseSchema.safeParse(raw);
  if (!parsed.success) {
    const { summary, fieldErrors } = formatFieldErrors(parsed.error);
    return { ok: false, error: summary, fieldErrors };
  }
  const data = parsed.data;
  const email = normalizeEmail(data.email);
  const mobile = normalizeMobile(data.mobile);
  if (!email && !mobile) {
    return {
      ok: false,
      error: "Please provide a mobile number or email address.",
      fieldErrors: {
        mobile: ["Mobile or email is required"],
        email: ["Mobile or email is required"],
      },
    };
  }

  // Validate attachment metadata (keys must be server-issued upload prefix and exist).
  const attachments = data.attachments ?? [];
  for (const a of attachments) {
    if (!isValidEnquiryUploadKey(a.fileKey)) {
      return { ok: false, error: "Invalid attachment reference" };
    }
  }
  if (attachments.length > 0) {
    const exists = await Promise.all(attachments.map((a) => headObjectExists(a.fileKey)));
    if (exists.some((v) => !v)) {
      return { ok: false, error: "One or more attachments could not be verified. Please re-upload." };
    }
  }

  const buildTrackingUrl = (token: string) => {
    const baseUrl = (opts?.appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
    return baseUrl ? `${baseUrl}/track/${token}` : `/track/${token}`;
  };

  const idempotencyKey = sanitize(data.idempotency_key);

  try {
    // Server-side idempotency: repeated submit with the same key returns the original record.
    if (idempotencyKey) {
      const existing = await prismadb.crm_Enquiries.findUnique({
        where: { idempotency_key: idempotencyKey },
        select: { ref_id: true, tracking_token: true },
      });
      if (existing) {
        return {
          ok: true,
          refId: existing.ref_id,
          trackingToken: existing.tracking_token,
          trackingUrl: buildTrackingUrl(existing.tracking_token),
        };
      }
    }

    await ensureDefaultStages(data.type as EnquiryType);
    const [refId, stage, assignedTo, duplicates] = await Promise.all([
      generateUniqueRefId(),
      getDefaultStageName(data.type as EnquiryType),
      resolveAssignment({ type: data.type as EnquiryType, state: data.state }),
      findDuplicates({ email, mobile: data.mobile ?? null }),
    ]);

    const trackingToken = makeTrackingToken();
    const primaryContact = duplicates.find((d) => d.kind === "contact");
    const primaryLead = duplicates.find((d) => d.kind === "lead");
    const primaryAccount = duplicates.find((d) => d.kind === "account");

    const enquiry = await prismadb.crm_Enquiries.create({
      data: {
        v: 0,
        ref_id: refId,
        tracking_token: trackingToken,
        idempotency_key: idempotencyKey,
        type: data.type,
        source: data.source,
        stage,
        status: "NEW",
        customer_visible_status: "RECEIVED",
        name: data.name.trim(),
        firm_name: sanitize(data.firm_name),
        company: sanitize(data.company),
        mobile: sanitize(data.mobile),
        email,
        state: sanitize(data.state),
        district: sanitize(data.district),
        pincode: sanitize(data.pincode),
        country: sanitize(data.country) ?? "India",
        territory_wanted: sanitize(data.territory_wanted),
        current_business: sanitize(data.current_business),
        years_experience: sanitize(data.years_experience),
        drug_license_no: sanitize(data.drug_license_no),
        gstin: sanitize(data.gstin),
        product_category: sanitize(data.product_category),
        products_interest: sanitize(data.products_interest),
        expected_monthly_qty: sanitize(data.expected_monthly_qty),
        packaging_needs: sanitize(data.packaging_needs),
        own_brand: data.own_brand ?? null,
        samples_needed: data.samples_needed ?? null,
        timeline: sanitize(data.timeline),
        quantity: sanitize(data.quantity),
        preferred_incoterms: sanitize(data.preferred_incoterms),
        preferred_port: sanitize(data.preferred_port),
        registration_dossier: data.registration_dossier ?? null,
        importer_licence: data.importer_licence ?? null,
        message: sanitize(data.message),
        utm_source: sanitize(data.utm_source),
        utm_medium: sanitize(data.utm_medium),
        utm_campaign: sanitize(data.utm_campaign),
        utm_term: sanitize(data.utm_term),
        utm_content: sanitize(data.utm_content),
        gclid: sanitize(data.gclid),
        fbclid: sanitize(data.fbclid),
        landing_page: sanitize(data.landing_page),
        referrer: sanitize(data.referrer),
        user_agent: sanitize(data.user_agent),
        assigned_to: assignedTo,
        lead_id: primaryLead?.id ?? null,
        account_id: primaryAccount?.id ?? null,
        contact_id: primaryContact?.id ?? null,
        attachments:
          attachments.length > 0
            ? {
                create: attachments.map((a) => ({
                  file_name: a.fileName,
                  file_key: a.fileKey,
                  mime_type: a.mimeType,
                  size: a.size,
                  uploaded_by: "PUBLIC_FORM",
                })),
              }
            : undefined,
      },
      select: { id: true, ref_id: true, tracking_token: true, assigned_to: true },
    });

    // Auto-create first follow-up task for assignee (1 business day).
    if (enquiry.assigned_to) {
      const due = addBusinessDays(new Date(), 1);
      try {
        await prismadb.crm_Accounts_Tasks.create({
          data: {
            v: 0,
            title: `Follow up enquiry ${enquiry.ref_id}`,
            content: `New ${data.type} enquiry from ${data.name}. Ref: ${enquiry.ref_id}`,
            priority: "high",
            taskStatus: "ACTIVE",
            user: enquiry.assigned_to,
            createdBy: enquiry.assigned_to,
            dueDateAt: due,
          },
        });
      } catch (e) {
        console.error("[ENQUIRY_FOLLOWUP_TASK_FAILED]", e);
      }
    }

    // Emit event for Inngest follow-up automation (idempotent safety net).
    try {
      await inngest.send({
        name: "crm/enquiry.created",
        data: {
          enquiry_id: enquiry.id,
          ref_id: enquiry.ref_id,
          type: data.type,
          name: data.name.trim(),
          assigned_to: enquiry.assigned_to,
        },
      });
    } catch (e) {
      console.error("[ENQUIRY_INNGEST_EVENT_FAILED]", e);
    }

    // System note for duplicates (best-effort; must not fail saved enquiry).
    if (duplicates.length > 0) {
      try {
        const lines = duplicates
          .slice(0, 8)
          .map((d) => `- ${d.kind}: ${d.label} (${d.id})`)
          .join("\n");
        await prismadb.crm_EnquiryNotes.create({
          data: {
            enquiry_id: enquiry.id,
            author_name: "System",
            is_internal: true,
            body: `Possible duplicates detected on submission:\n${lines}`,
          },
        });
      } catch (e) {
        console.error("[ENQUIRY_DUPLICATE_NOTE_FAILED]", e);
      }
    }

    // Best-effort audit log (must not fail saved enquiry).
    try {
      await writeAuditLog({
        entityType: "enquiry",
        entityId: enquiry.id,
        action: "created",
        changes: null,
        userId: enquiry.assigned_to ?? null,
      });
    } catch (e) {
      console.error("[ENQUIRY_AUDIT_LOG_FAILED]", e);
    }

    try {
      revalidatePath("/[locale]/(routes)/crm/enquiries", "page");
    } catch (e) {
      console.error("[ENQUIRY_REVALIDATE_FAILED]", e);
    }

    const trackingUrl = buildTrackingUrl(enquiry.tracking_token);

    // Best-effort emails with timeout (must not fail or stall saved enquiry).
    try {
      await withTimeout(
        sendEnquiryCreatedEmails({
          enquiry: {
            refId: enquiry.ref_id,
            type: data.type as EnquiryType,
            name: data.name.trim(),
            email,
            mobile: sanitize(data.mobile),
            state: sanitize(data.state),
            message: sanitize(data.message),
            locale: data.locale ?? "en",
            trackingUrl,
          },
          assignedToUserId: enquiry.assigned_to,
        }),
        5000,
        "sendEnquiryCreatedEmails"
      );
    } catch (e) {
      console.error("[ENQUIRY_EMAIL_FAILED]", e);
    }

    return {
      ok: true,
      refId: enquiry.ref_id,
      trackingToken: enquiry.tracking_token,
      trackingUrl,
    };
  } catch (error) {
    // Handle concurrent double-submit race on idempotency_key.
    if (idempotencyKey && getErrorCode(error) === "P2002") {
      try {
        const winner = await prismadb.crm_Enquiries.findUnique({
          where: { idempotency_key: idempotencyKey },
          select: { ref_id: true, tracking_token: true },
        });
        if (winner) {
          return {
            ok: true,
            refId: winner.ref_id,
            trackingToken: winner.tracking_token,
            trackingUrl: buildTrackingUrl(winner.tracking_token),
          };
        }
      } catch (lookupErr) {
        console.error("[CREATE_PUBLIC_ENQUIRY_IDEMPOTENCY_LOOKUP]", lookupErr);
      }
    }

    console.error("[CREATE_PUBLIC_ENQUIRY]", error);
    if (isMissingSchemaError(error) || isDatabaseConnectionError(error)) {
      return {
        ok: false,
        error: "Our enquiry service is temporarily unavailable. Please try again shortly or contact us via WhatsApp/phone.",
        statusCode: 503,
      };
    }
    return {
      ok: false,
      error: describeDatabaseError(error, "Failed to save enquiry"),
      statusCode: 500,
    };
  }
}
