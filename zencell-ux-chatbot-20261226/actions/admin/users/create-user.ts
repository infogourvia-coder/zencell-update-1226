"use server";
import { hashPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { normalizeWhatsAppNumber, STAFF_DEPARTMENTS, type StaffDepartment } from "@/lib/staff";

// Admin creates a login (or sets a new password for an existing user). No email is sent.
export const createUserWithPassword = async (data: {
  name: string;
  email: string;
  password: string;
  role: "user" | "manager" | "admin";
  whatsapp_number?: string | null;
  department?: StaffDepartment | "" | null;
  designation?: string | null;
  reports_to?: string | null;
  whatsapp_consent?: boolean;
}) => {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const name = data.name?.trim();
  const email = data.email?.trim().toLowerCase();
  const { password, role } = data;

  if (!name || !email) return { error: "Name and email are required" };
  if (!password || password.length < 8 || password.length > 128)
    return { error: "Password must be 8 to 128 characters" };
  if (!["user", "manager", "admin"].includes(role)) return { error: "Invalid role" };

  const dept = data.department ? data.department : null;
  if (dept && !(STAFF_DEPARTMENTS as readonly string[]).includes(dept)) {
    return { error: "Invalid department" };
  }

  const phoneRes = normalizeWhatsAppNumber(data.whatsapp_number);
  if (!phoneRes.ok) return { error: phoneRes.error };

  const designation = data.designation?.trim() || null;
  const reportsTo = data.reports_to?.trim() || null;
  const whatsappConsent = Boolean(data.whatsapp_consent);

  try {
    const hash = await hashPassword(password);
    const existing = await prismadb.users.findUnique({ where: { email } });

    if (phoneRes.value) {
      const phoneDup = await prismadb.users.findFirst({
        where: {
          whatsapp_number: phoneRes.value,
          ...(existing ? { id: { not: existing.id } } : {}),
        },
        select: { id: true, name: true, email: true },
      });
      if (phoneDup) {
        return {
          error: `WhatsApp number ${phoneRes.value} is already assigned to ${phoneDup.name || phoneDup.email}.`,
        };
      }
    }

    const user = existing
      ? await prismadb.users.update({
          where: { id: existing.id },
          data: {
            ...(phoneRes.value !== null ? { whatsapp_number: phoneRes.value } : {}),
            ...(dept !== null ? { department: dept } : {}),
            ...(designation !== null ? { designation } : {}),
            ...(reportsTo !== null ? { reports_to: reportsTo } : {}),
            ...(whatsappConsent && !existing.whatsapp_consent
              ? { whatsapp_consent: true, whatsapp_consent_at: new Date() }
              : {}),
          },
        })
      : await prismadb.users.create({
          data: {
            name,
            email,
            role,
            userStatus: "ACTIVE",
            active: true,
            emailVerified: true,
            whatsapp_number: phoneRes.value,
            department: dept,
            designation,
            reports_to: reportsTo,
            whatsapp_consent: whatsappConsent,
            whatsapp_consent_at: whatsappConsent ? new Date() : null,
          },
        });

    const account = await prismadb.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    if (account) {
      await prismadb.account.update({ where: { id: account.id }, data: { password: hash } });
    } else {
      await prismadb.account.create({
        data: { userId: user.id, accountId: user.id, providerId: "credential", password: hash },
      });
    }
    // Log the user out everywhere after a password change.
    if (existing) await prismadb.session.deleteMany({ where: { userId: user.id } });

    revalidatePath("/[locale]/(routes)/admin", "page");
    return { updated: Boolean(existing) };
  } catch (error) {
    console.log("[CREATE_USER]", error);
    return { error: "Failed to save user" };
  }
};
