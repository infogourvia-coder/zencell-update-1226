"use server";

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, AuthenticationError } from "@/lib/authz";

export type CampaignAttributionRow = {
  campaign: string;
  enquiries: number;
  orders: number;
  orderValue: number;
};

/**
 * Reports enquiries, linked orders, and total order value grouped by utm_campaign.
 */
export async function getCampaignAttributionReport(params?: {
  from?: Date;
  to?: Date;
}): Promise<CampaignAttributionRow[]> {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return [];
    throw e;
  }

  const from = params?.from ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const to = params?.to ?? new Date();
  const scopeWhere =
    user.role === "admin" || user.role === "manager"
      ? {}
      : { OR: [{ assigned_to: user.id }, { createdBy: user.id }] };

  try {
    const enquiries = await (prismadb as any).crm_Enquiries.findMany({
      where: { ...scopeWhere, createdAt: { gte: from, lte: to } },
      select: {
        id: true,
        utm_campaign: true,
        source: true,
        orders: {
          select: { id: true, order_value: true },
        },
      },
    });

    const buckets = new Map<string, CampaignAttributionRow>();
    for (const e of enquiries) {
      const key = (e.utm_campaign || e.source || "Direct / Unknown").trim();
      const row = buckets.get(key) ?? {
        campaign: key,
        enquiries: 0,
        orders: 0,
        orderValue: 0,
      };
      row.enquiries += 1;
      for (const o of e.orders ?? []) {
        row.orders += 1;
        row.orderValue += o.order_value ? Number(o.order_value) : 0;
      }
      buckets.set(key, row);
    }

    return Array.from(buckets.values()).sort(
      (a, b) => b.orderValue - a.orderValue || b.enquiries - a.enquiries
    );
  } catch (err) {
    // Graceful fallback if Phase 7/7B migration is not yet applied.
    console.warn("[CAMPAIGN_ATTRIBUTION_REPORT]", err);
    return [];
  }
}
