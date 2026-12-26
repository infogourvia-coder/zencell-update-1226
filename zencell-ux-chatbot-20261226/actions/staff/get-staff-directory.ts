"use server";

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated } from "@/lib/authz";
import { canViewWhatsAppNumber, type StaffDepartment } from "@/lib/staff";

export type StaffDirectoryEntry = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  department: StaffDepartment | null;
  designation: string | null;
  reports_to: string | null;
  manager_name: string | null;
  active: boolean;
  userStatus: string;
  whatsapp_number: string | null;
  whatsapp_consent: boolean;
  can_view_whatsapp: boolean;
};

export async function getStaffDirectory(): Promise<StaffDirectoryEntry[]> {
  const actor = await requireAuthenticated();

  const users = await prismadb.users.findMany({
    orderBy: [{ department: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department: true,
      designation: true,
      reports_to: true,
      active: true,
      userStatus: true,
      whatsapp_number: true,
      whatsapp_consent: true,
    },
  });

  const nameById = new Map(users.map((u) => [u.id, u.name || u.email]));

  return users.map((u) => {
    const canView = canViewWhatsAppNumber(actor.role, actor.id, u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department as StaffDepartment | null,
      designation: u.designation,
      reports_to: u.reports_to,
      manager_name: u.reports_to ? nameById.get(u.reports_to) ?? null : null,
      active: u.active,
      userStatus: u.userStatus,
      // Never leak other staff WhatsApp numbers to regular users.
      whatsapp_number: canView ? u.whatsapp_number : null,
      whatsapp_consent: u.whatsapp_consent,
      can_view_whatsapp: canView,
    };
  });
}
