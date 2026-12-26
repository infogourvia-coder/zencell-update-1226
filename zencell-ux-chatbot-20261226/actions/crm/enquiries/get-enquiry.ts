"use server";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { assertCanReadEnquiry } from "./get-enquiries";
import { findDuplicates } from "@/lib/enquiries/server";

export const getEnquiry = async (enquiryId: string) => {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return null;
    throw e;
  }
  try {
    await assertCanReadEnquiry(user, enquiryId);
  } catch (e) {
    if (e instanceof AuthorizationError) return null;
    throw e;
  }

  const enquiry = await prismadb.crm_Enquiries.findUnique({
    where: { id: enquiryId },
    include: {
      assigned_to_user: { select: { id: true, name: true, email: true } },
      lead: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      account: { select: { id: true, name: true, email: true, office_phone: true } },
      contact: { select: { id: true, first_name: true, last_name: true, email: true, mobile_phone: true } },
      opportunity: { select: { id: true, name: true, status: true } },
      notes: { orderBy: { createdAt: "desc" }, take: 100 },
      attachments: { orderBy: { createdAt: "desc" }, take: 100 },
    },
  });
  if (!enquiry) return null;

  const duplicates = await findDuplicates({ email: enquiry.email, mobile: enquiry.mobile });
  return { ...enquiry, duplicates };
};
