"use server";
import { cache } from "react";
import { prismadb } from "@/lib/prisma";
import {
  requireAuthenticated,
  AuthenticationError,
  AuthorizationError,
} from "@/lib/authz";

export type EnquiryListFilters = {
  type?: string;
  source?: string;
  stage?: string;
  assignedTo?: string;
  search?: string;
};

function enquiryReadScopeWhere(user: { id: string; role: string }) {
  if (user.role === "admin" || user.role === "manager") return {};
  return {
    OR: [
      { assigned_to: user.id },
      { createdBy: user.id },
      { lead: { OR: [{ assigned_to: user.id }, { createdBy: user.id }] } },
      { account: { OR: [{ assigned_to: user.id }, { createdBy: user.id }] } },
    ],
  };
}

export const getEnquiries = cache(async (filters: EnquiryListFilters = {}) => {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return [];
    throw e;
  }

  const where: any = { ...enquiryReadScopeWhere(user) };
  if (filters.type) where.type = filters.type;
  if (filters.source) where.source = filters.source;
  if (filters.stage) where.stage = filters.stage;
  if (filters.assignedTo) where.assigned_to = filters.assignedTo;
  if (filters.search) {
    const q = filters.search.trim();
    if (q) {
      where.AND = [
        ...(where.AND ?? []),
        {
          OR: [
            { ref_id: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { firm_name: { contains: q, mode: "insensitive" } },
            { company: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { mobile: { contains: q } },
            { state: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }
  }

  return prismadb.crm_Enquiries.findMany({
    where,
    select: {
      id: true,
      ref_id: true,
      type: true,
      source: true,
      stage: true,
      status: true,
      name: true,
      firm_name: true,
      company: true,
      mobile: true,
      email: true,
      state: true,
      district: true,
      utm_source: true,
      utm_medium: true,
      utm_campaign: true,
      utm_term: true,
      utm_content: true,
      gclid: true,
      fbclid: true,
      landing_page: true,
      referrer: true,
      user_agent: true,
      product_category: true,
      products_interest: true,
      createdAt: true,
      assigned_to_user: { select: { id: true, name: true, email: true } },
      notes: { take: 1, orderBy: { createdAt: "desc" }, select: { body: true, createdAt: true } },
      lead: { select: { id: true, firstName: true, lastName: true } },
      account: { select: { id: true, name: true } },
      contact: { select: { id: true, first_name: true, last_name: true } },
      opportunity: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
});

export async function assertCanReadEnquiry(user: { id: string; role: string }, enquiryId: string) {
  const row = await prismadb.crm_Enquiries.findFirst({
    where: { id: enquiryId, ...enquiryReadScopeWhere(user) },
    select: { id: true },
  });
  if (!row) throw new AuthorizationError();
}

export async function assertCanWriteEnquiry(user: { id: string; role: string }, enquiryId: string) {
  if (user.role === "admin" || user.role === "manager") {
    const row = await prismadb.crm_Enquiries.findUnique({ where: { id: enquiryId }, select: { id: true } });
    if (!row) throw new AuthorizationError();
    return;
  }
  const row = await prismadb.crm_Enquiries.findFirst({
    where: { id: enquiryId, OR: [{ assigned_to: user.id }, { createdBy: user.id }] },
    select: { id: true },
  });
  if (!row) throw new AuthorizationError();
}
