import "server-only";
import { prismadb } from "@/lib/prisma";
import { DEFAULT_ENQUIRY_STAGES, type EnquiryType, makeRefId } from "@/lib/enquiries";

export async function generateUniqueRefId(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const ref = makeRefId();
    const exists = await prismadb.crm_Enquiries.findUnique({
      where: { ref_id: ref },
      select: { id: true },
    });
    if (!exists) return ref;
  }
  // Fallback: timestamp suffix guarantees uniqueness.
  const year = new Date().getFullYear();
  return `ZH-${year}-${Date.now().toString().slice(-7)}`;
}

export async function ensureDefaultStages(type: EnquiryType) {
  const count = await prismadb.crm_EnquiryStages.count({ where: { type } });
  if (count > 0) return;
  const defaults = DEFAULT_ENQUIRY_STAGES[type];
  await prismadb.crm_EnquiryStages.createMany({
    data: defaults.map((name, idx) => ({
      type,
      name,
      order: idx,
      is_default: idx === 0,
      is_active: true,
    })),
    skipDuplicates: true,
  });
}

export async function getDefaultStageName(type: EnquiryType): Promise<string> {
  await ensureDefaultStages(type);
  const stage = await prismadb.crm_EnquiryStages.findFirst({
    where: { type, is_active: true },
    orderBy: [{ is_default: "desc" }, { order: "asc" }],
    select: { name: true },
  });
  return stage?.name ?? DEFAULT_ENQUIRY_STAGES[type][0];
}

export function addBusinessDays(date: Date, days: number): Date {
  const out = new Date(date);
  let added = 0;
  while (added < days) {
    out.setDate(out.getDate() + 1);
    const day = out.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return out;
}

export async function resolveAssignment(params: {
  type: EnquiryType;
  state?: string | null;
}): Promise<string | null> {
  const state = (params.state ?? "").trim() || null;

  const rules = await prismadb.crm_EnquiryAssignmentRules.findMany({
    where: { is_active: true },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    select: { assignee_id: true, type: true, state: true },
  });

  const normState = state?.toLowerCase() ?? null;
  const pick = (pred: (r: { type: string | null; state: string | null }) => boolean) =>
    rules.find((r) => pred(r))?.assignee_id ?? null;

  // type + state
  if (normState) {
    const hit = pick(
      (r) => r.type === params.type && (r.state ?? "").toLowerCase() === normState
    );
    if (hit) return hit;
  }
  // type only
  const typeOnly = pick((r) => r.type === params.type && !r.state);
  if (typeOnly) return typeOnly;
  // any state match
  if (normState) {
    const stateOnly = pick((r) => !r.type && (r.state ?? "").toLowerCase() === normState);
    if (stateOnly) return stateOnly;
  }
  // global
  const global = pick((r) => !r.type && !r.state);
  if (global) return global;

  // deterministic fallback: active admin/manager/sales user with fewest open enquiries
  const users = await prismadb.users.findMany({
    where: {
      userStatus: "ACTIVE",
      role: { in: ["admin", "manager"] },
    },
    select: { id: true, created_on: true },
    orderBy: { created_on: "asc" },
  });
  if (users.length === 0) return null;

  const counts = await prismadb.crm_Enquiries.groupBy({
    by: ["assigned_to"],
    where: { assigned_to: { in: users.map((u) => u.id) }, status: { not: "CLOSED" } },
    _count: { _all: true },
  });
  const countMap = new Map<string, number>();
  for (const c of counts) if (c.assigned_to) countMap.set(c.assigned_to, c._count._all);
  let best = users[0].id;
  let bestCount = countMap.get(best) ?? 0;
  for (const u of users.slice(1)) {
    const n = countMap.get(u.id) ?? 0;
    if (n < bestCount) {
      best = u.id;
      bestCount = n;
    }
  }
  return best;
}

export type DuplicateMatch = {
  kind: "contact" | "lead" | "account";
  id: string;
  label: string;
  email?: string | null;
  mobile?: string | null;
};

export async function findDuplicates(params: {
  email?: string | null;
  mobile?: string | null;
}): Promise<DuplicateMatch[]> {
  const email = params.email?.trim().toLowerCase() || null;
  const mobileDigits = (params.mobile ?? "").replace(/\D/g, "");
  const mobileTail = mobileDigits.length > 10 ? mobileDigits.slice(-10) : mobileDigits || null;
  if (!email && !mobileTail) return [];

  const ors: any[] = [];
  if (email) {
    ors.push({ email: { equals: email, mode: "insensitive" } });
  }
  if (mobileTail) {
    ors.push({ mobile_phone: { contains: mobileTail } });
    ors.push({ office_phone: { contains: mobileTail } });
  }
  // For leads/accounts search by mobile-like fields
  const leadOrs: any[] = [];
  const accountOrs: any[] = [];
  if (email) {
    leadOrs.push({ email: { equals: email, mode: "insensitive" } });
    accountOrs.push({ email: { equals: email, mode: "insensitive" } });
  }
  if (mobileTail) {
    leadOrs.push({ phone: { contains: mobileTail } });
    accountOrs.push({ office_phone: { contains: mobileTail } });
  }

  const [contacts, leads, accounts] = await Promise.all([
    ors.length
      ? prismadb.crm_Contacts.findMany({
          where: { deletedAt: null, OR: ors },
          select: { id: true, first_name: true, last_name: true, email: true, mobile_phone: true },
          take: 5,
        })
      : Promise.resolve([]),
    leadOrs.length
      ? prismadb.crm_Leads.findMany({
          where: { deletedAt: null, OR: leadOrs },
          select: { id: true, firstName: true, lastName: true, email: true, phone: true },
          take: 5,
        })
      : Promise.resolve([]),
    accountOrs.length
      ? prismadb.crm_Accounts.findMany({
          where: { deletedAt: null, OR: accountOrs },
          select: { id: true, name: true, email: true, office_phone: true },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  const out: DuplicateMatch[] = [];
  for (const c of contacts) {
    out.push({
      kind: "contact",
      id: c.id,
      label: [c.first_name, c.last_name].filter(Boolean).join(" ") || c.email || c.id,
      email: c.email,
      mobile: c.mobile_phone,
    });
  }
  for (const l of leads) {
    out.push({
      kind: "lead",
      id: l.id,
      label: [l.firstName, l.lastName].filter(Boolean).join(" ") || l.email || l.id,
      email: l.email,
      mobile: l.phone,
    });
  }
  for (const a of accounts) {
    out.push({
      kind: "account",
      id: a.id,
      label: a.name,
      email: a.email,
      mobile: a.office_phone,
    });
  }
  return out;
}
