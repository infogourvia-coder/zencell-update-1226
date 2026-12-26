import { revalidatePath } from "next/cache";

const LOCALES = ["en", "hi"] as const;

/**
 * Reliable Next.js 16 revalidation for localized manufacturing, task, and WhatsApp routes.
 * Calls both concrete locale paths (reliable in App Router) and dynamic route patterns.
 */
export function revalidateOrderWorkflowPaths(orderId?: string | null) {
  try {
    revalidatePath("/[locale]/(routes)/crm/tasks", "page");
    revalidatePath("/[locale]/(routes)/crm/orders", "page");
    revalidatePath("/[locale]/(routes)/crm/tracking", "page");
    revalidatePath("/[locale]/(routes)/crm/messages", "page");
    revalidatePath("/[locale]/(routes)/dashboard", "page");

    if (orderId) {
      revalidatePath(`/[locale]/(routes)/crm/orders/${orderId}`, "page");
    }

    for (const locale of LOCALES) {
      revalidatePath(`/${locale}/crm/tasks`, "page");
      revalidatePath(`/${locale}/crm/orders`, "page");
      revalidatePath(`/${locale}/crm/tracking`, "page");
      revalidatePath(`/${locale}/crm/messages`, "page");
      revalidatePath(`/${locale}/dashboard`, "page");
      if (orderId) {
        revalidatePath(`/${locale}/crm/orders/${orderId}`, "page");
      }
    }
  } catch {
    // Safe no-op in non-Next test environments
  }
}

export function revalidateApprovalPaths() {
  try {
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(site)/approvals", "page");
    revalidatePath("/[locale]/(routes)/admin/website/approvals", "page");

    for (const locale of LOCALES) {
      revalidatePath(`/${locale}/approvals`, "page");
      revalidatePath(`/${locale}/admin/website/approvals`, "page");
    }
  } catch {
    // Safe no-op in non-Next test environments
  }
}
