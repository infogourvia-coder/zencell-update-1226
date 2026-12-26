"use server";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, AuthenticationError } from "@/lib/authz";

export type NameValue = { name: string; value: number };

export type EnquiryReport = {
  total: number;
  today: number;
  thisWeek: number;
  from: Date;
  to: Date;
  bySource: NameValue[];
  byCampaign: NameValue[];
  byType: NameValue[];
  byStage: NameValue[];
  byState: NameValue[];
  byTerritory: NameValue[];
  avgResponseHours: number | null;
  responseSampleCount: number;
  convertedCount: number;
  conversionRate: number;
  conversionLabel: string;
  todayByType: NameValue[];
  thisWeekByType: NameValue[];
};

function scopeWhere(user: { id: string; role: string }) {
  if (user.role === "admin" || user.role === "manager") return {};
  return { OR: [{ assigned_to: user.id }, { createdBy: user.id }] };
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek() {
  const d = startOfToday();
  const day = d.getDay();
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

function pct(n: number, total: number) {
  if (!total) return 0;
  return Math.round((n / total) * 1000) / 10;
}

function normalizeTerritory(state: string | null, district: string | null, territory: string | null) {
  const t = (territory || "").trim();
  if (t) return t;
  const s = (state || "").trim();
  const d = (district || "").trim();
  if (s && d) return s + " / " + d;
  return s || d || "Unspecified";
}

export async function getEnquiryReport(params?: {
  from?: Date;
  to?: Date;
}): Promise<EnquiryReport | null> {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return null;
    throw e;
  }
  const baseScope = scopeWhere(user);
  const from = params?.from ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const to = params?.to ?? new Date();
  const where: any = { ...baseScope, createdAt: { gte: from, lte: to } };

  const todayStart = startOfToday();
  const weekStart = startOfWeek();
  const todayWhere = { ...baseScope, createdAt: { gte: todayStart } };
  const weekWhere = { ...baseScope, createdAt: { gte: weekStart } };

  const [
    bySource,
    byCampaign,
    byType,
    byStage,
    byState,
    total,
    today,
    thisWeek,
    convertedCount,
    territoryRows,
    enquiriesWithNotes,
    todayByType,
    thisWeekByType,
  ] = await Promise.all([
    prismadb.crm_Enquiries.groupBy({ by: ["source"], where, _count: { _all: true }, orderBy: { _count: { source: "desc" } } }),
    prismadb.crm_Enquiries.groupBy({ by: ["utm_campaign"], where, _count: { _all: true }, orderBy: { _count: { utm_campaign: "desc" } }, take: 20 }),
    prismadb.crm_Enquiries.groupBy({ by: ["type"], where, _count: { _all: true }, orderBy: { _count: { type: "desc" } } }),
    prismadb.crm_Enquiries.groupBy({ by: ["stage"], where, _count: { _all: true }, orderBy: { _count: { stage: "desc" } } }),
    prismadb.crm_Enquiries.groupBy({ by: ["state"], where, _count: { _all: true }, orderBy: { _count: { state: "desc" } }, take: 10 }),
    prismadb.crm_Enquiries.count({ where }),
    prismadb.crm_Enquiries.count({ where: todayWhere }),
    prismadb.crm_Enquiries.count({ where: weekWhere }),
    prismadb.crm_Enquiries.count({ where: { ...where, opportunity_id: { not: null } } }),
    prismadb.crm_Enquiries.findMany({
      where,
      select: { state: true, district: true, territory_wanted: true },
    }),
    prismadb.crm_Enquiries.findMany({
      where,
      select: {
        createdAt: true,
        notes: { select: { createdAt: true }, orderBy: { createdAt: "asc" }, take: 1 },
      },
    }),
    prismadb.crm_Enquiries.groupBy({ by: ["type"], where: todayWhere, _count: { _all: true }, orderBy: { _count: { type: "desc" } } }),
    prismadb.crm_Enquiries.groupBy({ by: ["type"], where: weekWhere, _count: { _all: true }, orderBy: { _count: { type: "desc" } } }),
  ]);

  const diffs: number[] = [];
  for (const e of enquiriesWithNotes) {
    const first = e.notes[0]?.createdAt;
    if (!first) continue;
    const hrs = (first.getTime() - e.createdAt.getTime()) / (1000 * 60 * 60);
    if (hrs >= 0) diffs.push(hrs);
  }
  const responseSampleCount = diffs.length;
  const avgResponseHours = diffs.length ? Math.round((diffs.reduce((a, b) => a + b, 0) / diffs.length) * 10) / 10 : null;

  const territoryMap = new Map<string, number>();
  for (const r of territoryRows) {
    const name = normalizeTerritory(r.state, r.district, r.territory_wanted);
    territoryMap.set(name, (territoryMap.get(name) || 0) + 1);
  }
  const byTerritory = Array.from(territoryMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  return {
    total,
    today,
    thisWeek,
    from,
    to,
    bySource: bySource.map((r) => ({ name: r.source || "UNKNOWN", value: r._count._all })),
    byCampaign: byCampaign.filter((r) => r.utm_campaign).map((r) => ({ name: r.utm_campaign as string, value: r._count._all })),
    byType: byType.map((r) => ({ name: r.type || "UNKNOWN", value: r._count._all })),
    byStage: byStage.map((r) => ({ name: r.stage || "UNKNOWN", value: r._count._all })),
    byState: byState.map((r) => ({ name: r.state || "Unspecified", value: r._count._all })),
    byTerritory,
    avgResponseHours,
    responseSampleCount,
    convertedCount,
    conversionRate: pct(convertedCount, total),
    conversionLabel: "Enquiry to deal (linked opportunity)",
    todayByType: todayByType.map((r) => ({ name: r.type || "UNKNOWN", value: r._count._all })),
    thisWeekByType: thisWeekByType.map((r) => ({ name: r.type || "UNKNOWN", value: r._count._all })),
  };
}
