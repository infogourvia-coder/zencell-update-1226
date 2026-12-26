"use server";

import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { parseSpreadsheetFile } from "@/lib/spreadsheet/parse";
import { writeAuditLog } from "@/lib/audit-log";
import {
  normalizeWhatsAppNumber,
  parseBooleanFlag,
  parseDepartment,
  type StaffDepartment,
} from "@/lib/staff";

const MAX_ROWS = 500;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const VALID_ROLES = new Set(["user", "manager", "admin"]);

export type StaffImportResult = {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  error?: string;
};

function getField(row: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) {
      return String(row[key]).trim();
    }
    const found = Object.keys(row).find(
      (k) => k.trim().toLowerCase() === key.toLowerCase()
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return "";
}

export async function importStaffFromSpreadsheet(
  formData: FormData
): Promise<StaffImportResult> {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) {
      return { created: 0, updated: 0, skipped: 0, errors: [], error: "Unauthorized" };
    }
    if (e instanceof AuthorizationError) {
      return { created: 0, updated: 0, skipped: 0, errors: [], error: "Forbidden" };
    }
    throw e;
  }

  const file = formData.get("file") as File | null;
  if (!file) {
    return { created: 0, updated: 0, skipped: 0, errors: [], error: "No file provided" };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      error: "File exceeds 5MB limit",
    };
  }
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".xlsx") && !lowerName.endsWith(".csv")) {
    return {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      error: "Please upload an .xlsx or .csv file",
    };
  }

  let rows: Record<string, string>[];
  try {
    rows = await parseSpreadsheetFile(file);
  } catch (err) {
    console.error("[IMPORT_STAFF_PARSE]", err);
    return {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      error: "Could not read the spreadsheet file",
    };
  }

  if (rows.length > MAX_ROWS) {
    return {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
      error: `Import limited to ${MAX_ROWS} rows. File contains ${rows.length} rows.`,
    };
  }

  const existingUsers = await prismadb.users.findMany({
    select: {
      id: true,
      email: true,
      whatsapp_number: true,
      whatsapp_consent: true,
    },
  });

  const userByEmail = new Map(existingUsers.map((u) => [u.email.toLowerCase(), u]));
  const phoneOwnerByNumber = new Map<string, string>();
  for (const u of existingUsers) {
    if (u.whatsapp_number) phoneOwnerByNumber.set(u.whatsapp_number, u.id);
  }

  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const errors: string[] = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  type PendingRow = {
    rowNum: number;
    name: string;
    email: string;
    phone: string | null;
    department: StaffDepartment | null;
    departmentProvided: boolean;
    designation: string | null;
    reportsToEmail: string | null;
    role: "user" | "manager" | "admin" | null;
    active: boolean | null;
    consent: boolean | null;
  };

  const validRows: PendingRow[] = [];

  rows.forEach((row, index) => {
    const rowNum = index + 2;
    const name = getField(row, "name", "full_name", "staff_name");
    const email = getField(row, "email", "work_email").toLowerCase();
    const rawPhone = getField(row, "whatsapp_number", "whatsapp", "phone", "mobile");
    const rawDept = getField(row, "department", "dept");
    const designation = getField(row, "designation", "title") || null;
    const reportsToEmail = getField(row, "reports_to_email", "reports_to", "manager_email").toLowerCase() || null;
    const rawRole = getField(row, "role").toLowerCase();
    const rawActive = getField(row, "active", "status");
    const rawConsent = getField(row, "whatsapp_consent", "consent");

    if (!name || !email) {
      errors.push(`Row ${rowNum}: name and email are required`);
      skipped++;
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Row ${rowNum}: invalid email "${email}"`);
      skipped++;
      return;
    }
    if (seenEmails.has(email)) {
      errors.push(`Row ${rowNum}: duplicate email "${email}" in file`);
      skipped++;
      return;
    }

    const phoneRes = normalizeWhatsAppNumber(rawPhone);
    if (!phoneRes.ok) {
      errors.push(`Row ${rowNum} (whatsapp_number): ${phoneRes.error}`);
      skipped++;
      return;
    }
    if (phoneRes.value) {
      if (seenPhones.has(phoneRes.value)) {
        errors.push(`Row ${rowNum} (whatsapp_number): duplicate number "${phoneRes.value}" in file`);
        skipped++;
        return;
      }
      const existingOwner = phoneOwnerByNumber.get(phoneRes.value);
      const currentUser = userByEmail.get(email);
      if (existingOwner && existingOwner !== currentUser?.id) {
        errors.push(`Row ${rowNum} (whatsapp_number): "${phoneRes.value}" is already assigned to another user`);
        skipped++;
        return;
      }
      seenPhones.add(phoneRes.value);
    }

    let department: StaffDepartment | null = null;
    if (rawDept) {
      department = parseDepartment(rawDept);
      if (!department) {
        errors.push(
          `Row ${rowNum} (department): invalid value "${rawDept}" (use RM, PM, PRODUCTION, QC, QA, DISPATCH, SALES, ACCOUNTS)`
        );
        skipped++;
        return;
      }
    }

    let role: "user" | "manager" | "admin" | null = null;
    if (rawRole) {
      if (!VALID_ROLES.has(rawRole)) {
        errors.push(`Row ${rowNum} (role): invalid role "${rawRole}" (use user, manager, admin)`);
        skipped++;
        return;
      }
      role = rawRole as "user" | "manager" | "admin";
    }

    const active = rawActive ? parseBooleanFlag(rawActive) : null;
    if (rawActive && active === null) {
      errors.push(`Row ${rowNum} (active): invalid value "${rawActive}" (use yes/no)`);
      skipped++;
      return;
    }

    const consent = rawConsent ? parseBooleanFlag(rawConsent) : null;
    if (rawConsent && consent === null) {
      errors.push(`Row ${rowNum} (whatsapp_consent): invalid value "${rawConsent}" (use yes/no)`);
      skipped++;
      return;
    }

    seenEmails.add(email);
    validRows.push({
      rowNum,
      name,
      email,
      phone: phoneRes.value,
      department,
      departmentProvided: Boolean(rawDept),
      designation,
      reportsToEmail,
      role,
      active,
      consent,
    });
  });

  // Pass 1: create/update staff rows (never overwrite non-empty fields with blank cells)
  const savedIdByEmail = new Map<string, string>();
  for (const [email, u] of Array.from(userByEmail.entries())) {
    savedIdByEmail.set(email, u.id);
  }

  for (const row of validRows) {
    try {
      const existing = userByEmail.get(row.email);
      if (existing) {
        const patch: Record<string, unknown> = { name: row.name };
        if (row.phone) patch.whatsapp_number = row.phone;
        if (row.departmentProvided) patch.department = row.department;
        if (row.designation) patch.designation = row.designation;
        if (row.role) patch.role = row.role;
        if (row.active !== null) {
          patch.active = row.active;
          patch.userStatus = row.active ? "ACTIVE" : "INACTIVE";
        }
        if (row.consent !== null) {
          patch.whatsapp_consent = row.consent;
          if (row.consent && !existing.whatsapp_consent) {
            patch.whatsapp_consent_at = new Date();
          } else if (!row.consent) {
            patch.whatsapp_consent_at = null;
          }
        }
        await prismadb.users.update({
          where: { id: existing.id },
          data: patch,
        });
        updated++;
      } else {
        const createdUser = await prismadb.users.create({
          data: {
            name: row.name,
            email: row.email,
            role: row.role ?? "user",
            whatsapp_number: row.phone,
            department: row.department,
            designation: row.designation,
            active: row.active ?? true,
            userStatus: row.active === false ? "INACTIVE" : "ACTIVE",
            whatsapp_consent: row.consent ?? false,
            whatsapp_consent_at: row.consent ? new Date() : null,
            emailVerified: false,
          },
          select: { id: true },
        });
        savedIdByEmail.set(row.email, createdUser.id);
        created++;
      }
    } catch (err) {
      console.error("[IMPORT_STAFF_ROW]", row.rowNum, err);
      errors.push(`Row ${row.rowNum}: failed to save "${row.email}"`);
      skipped++;
    }
  }

  // Pass 2: link reports_to once all users exist
  for (const row of validRows) {
    if (!row.reportsToEmail) continue;
    const userId = savedIdByEmail.get(row.email);
    const managerId = savedIdByEmail.get(row.reportsToEmail);
    if (!userId || !managerId || userId === managerId) {
      if (row.reportsToEmail && !managerId) {
        errors.push(`Row ${row.rowNum} (reports_to_email): manager "${row.reportsToEmail}" not found`);
      }
      continue;
    }
    try {
      await prismadb.users.update({
        where: { id: userId },
        data: { reports_to: managerId },
      });
    } catch (err) {
      console.error("[IMPORT_STAFF_REPORTS_TO]", row.rowNum, err);
    }
  }

  await writeAuditLog({
    entityType: "user",
    entityId: "staff_import",
    action: "imported",
    changes: [
      { field: "created", old: null, new: created },
      { field: "updated", old: null, new: updated },
      { field: "skipped", old: null, new: skipped },
    ],
    userId: actor.id,
  }).catch((err) => console.error("[IMPORT_STAFF_AUDIT]", err));

  revalidatePath("/[locale]/(routes)/admin/users", "page");
  revalidatePath("/[locale]/(routes)/employees", "page");

  return { created, updated, skipped, errors };
}
