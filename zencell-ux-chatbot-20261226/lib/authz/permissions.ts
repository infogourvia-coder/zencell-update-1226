import { prismadb } from "@/lib/prisma";
import type { StaffDepartment } from "@/lib/staff";
import type { AppRole } from "./roles";
import { mapLegacyRole } from "./roles";
import { AuthenticationError, AuthorizationError } from "./errors";
import { getSession } from "@/lib/auth-server";

export type PermissionModule =
  | "crm"
  | "quotations"
  | "orders"
  | "masters"
  | "formulations"
  | "inventory"
  | "procurement"
  | "production"
  | "qc"
  | "qa"
  | "packing"
  | "dispatch"
  | "cms"
  | "campaigns"
  | "reports"
  | "admin_config";

export type PermissionAction = "view" | "create" | "edit" | "approve" | "archive";

export interface PermissionSubject {
  id?: string;
  role: AppRole | string | null | undefined;
  department: StaffDepartment | string | null | undefined;
  active?: boolean | null;
}

type Rule = {
  /** If true, admin role is granted this permission (NEVER true for QC/QA quality approvals). */
  admin?: boolean;
  /** If true, manager role is granted this permission. */
  manager?: boolean;
  /** Departments allowed regardless of role (when active !== false). */
  departments?: ReadonlyArray<StaffDepartment>;
  /** If true, any authenticated active user may perform this action. */
  anyAuthenticated?: boolean;
};

/**
 * Authoritative ZenCell role + department permission matrix.
 *
 * Critical pharma control:
 * - Quality approvals (`qc:approve`, `qa:approve`) require the user to belong to
 *   the explicit `QC` or `QA` department. No silent admin/manager bypass is allowed.
 */
export const PERMISSION_MATRIX: Record<PermissionModule, Record<PermissionAction, Rule>> = {
  crm: {
    view: { anyAuthenticated: true },
    create: { admin: true, manager: true, departments: ["SALES", "ACCOUNTS"] },
    edit: { admin: true, manager: true, departments: ["SALES", "ACCOUNTS"] },
    approve: { admin: true, manager: true },
    archive: { admin: true, manager: true },
  },
  quotations: {
    view: { admin: true, manager: true, departments: ["SALES", "ACCOUNTS"] },
    create: { admin: true, manager: true, departments: ["SALES"] },
    edit: { admin: true, manager: true, departments: ["SALES"] },
    approve: { admin: true, manager: true },
    archive: { admin: true, manager: true },
  },
  orders: {
    view: { anyAuthenticated: true },
    create: { admin: true, manager: true, departments: ["SALES"] },
    edit: { admin: true, manager: true, departments: ["SALES", "PRODUCTION"] },
    approve: { admin: true, manager: true },
    archive: { admin: true },
  },
  masters: {
    view: { anyAuthenticated: true },
    create: { admin: true, manager: true, departments: ["PRODUCTION", "RM", "PM", "QA"] },
    edit: { admin: true, manager: true, departments: ["PRODUCTION", "RM", "PM", "QA"] },
    approve: { admin: true, departments: ["QA"] },
    archive: { admin: true },
  },
  formulations: {
    view: { admin: true, manager: true, departments: ["PRODUCTION", "QC", "QA", "RM", "PM"] },
    create: { admin: true, manager: true, departments: ["PRODUCTION", "QA"] },
    edit: { admin: true, manager: true, departments: ["PRODUCTION", "QA"] },
    // Approved formulations are controlled quality masters -> QA only
    approve: { departments: ["QA"] },
    archive: { admin: true, departments: ["QA"] },
  },
  inventory: {
    view: { admin: true, manager: true, departments: ["RM", "PM", "PRODUCTION", "QC", "QA", "DISPATCH", "ACCOUNTS"] },
    create: { admin: true, manager: true, departments: ["RM", "PM", "DISPATCH"] },
    edit: { admin: true, manager: true, departments: ["RM", "PM"] },
    approve: { admin: true, manager: true, departments: ["QA"] },
    archive: { admin: true },
  },
  procurement: {
    view: { admin: true, manager: true, departments: ["RM", "PM", "ACCOUNTS", "PRODUCTION"] },
    create: { admin: true, manager: true, departments: ["RM", "PM"] },
    edit: { admin: true, manager: true, departments: ["RM", "PM", "ACCOUNTS"] },
    approve: { admin: true, manager: true },
    archive: { admin: true },
  },
  production: {
    view: { admin: true, manager: true, departments: ["PRODUCTION", "RM", "PM", "QC", "QA", "DISPATCH"] },
    create: { admin: true, manager: true, departments: ["PRODUCTION"] },
    edit: { admin: true, manager: true, departments: ["PRODUCTION"] },
    approve: { admin: true, manager: true, departments: ["PRODUCTION", "QA"] },
    archive: { admin: true },
  },
  qc: {
    view: { admin: true, manager: true, departments: ["QC", "QA", "PRODUCTION", "RM", "PM"] },
    create: { departments: ["QC"] },
    edit: { departments: ["QC", "QA"] },
    // Strict QC-only quality decision (no admin/manager bypass)
    approve: { departments: ["QC"] },
    archive: { departments: ["QA"] },
  },
  qa: {
    view: { admin: true, manager: true, departments: ["QA", "QC", "PRODUCTION", "DISPATCH"] },
    create: { departments: ["QA"] },
    edit: { departments: ["QA"] },
    // Strict QA-only batch/order release decision (no admin/manager bypass)
    approve: { departments: ["QA"] },
    archive: { departments: ["QA"] },
  },
  packing: {
    view: { admin: true, manager: true, departments: ["PM", "PRODUCTION", "QC", "QA", "DISPATCH"] },
    create: { admin: true, manager: true, departments: ["PM", "PRODUCTION"] },
    edit: { admin: true, manager: true, departments: ["PM", "PRODUCTION"] },
    approve: { departments: ["QA"] },
    archive: { admin: true },
  },
  dispatch: {
    view: { admin: true, manager: true, departments: ["DISPATCH", "SALES", "ACCOUNTS", "QA"] },
    create: { admin: true, manager: true, departments: ["DISPATCH"] },
    edit: { admin: true, manager: true, departments: ["DISPATCH"] },
    approve: { admin: true, manager: true, departments: ["DISPATCH"] },
    archive: { admin: true },
  },
  cms: {
    view: { admin: true, manager: true },
    create: { admin: true, manager: true },
    edit: { admin: true, manager: true },
    approve: { admin: true },
    archive: { admin: true },
  },
  campaigns: {
    view: { admin: true, manager: true, departments: ["SALES"] },
    create: { admin: true, manager: true, departments: ["SALES"] },
    edit: { admin: true, manager: true, departments: ["SALES"] },
    approve: { admin: true, manager: true },
    archive: { admin: true, manager: true },
  },
  reports: {
    view: { admin: true, manager: true, departments: ["SALES", "ACCOUNTS", "QA"] },
    create: { admin: true, manager: true },
    edit: { admin: true, manager: true },
    approve: { admin: true },
    archive: { admin: true },
  },
  admin_config: {
    view: { admin: true },
    create: { admin: true },
    edit: { admin: true },
    approve: { admin: true },
    archive: { admin: true },
  },
};

export function canUserPerform(
  user: PermissionSubject | null | undefined,
  module: PermissionModule,
  action: PermissionAction
): boolean {
  if (!user) return false;
  if (user.active === false) return false;

  const rule = PERMISSION_MATRIX[module]?.[action];
  if (!rule) return false;

  if (rule.anyAuthenticated) return true;

  const role = mapLegacyRole(user.role);
  if (rule.admin && role === "admin") return true;
  if (rule.manager && role === "manager") return true;

  if (rule.departments && user.department) {
    return (rule.departments as ReadonlyArray<string>).includes(user.department);
  }

  return false;
}

export interface AuthorizedStaffUser {
  id: string;
  role: AppRole;
  department: StaffDepartment | null;
  active: boolean;
}

export async function requirePermission(
  module: PermissionModule,
  action: PermissionAction
): Promise<AuthorizedStaffUser> {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) throw new AuthenticationError();

  const dbUser = await prismadb.users.findUnique({
    where: { id: userId },
    select: { id: true, role: true, department: true, active: true },
  });
  if (!dbUser || dbUser.active === false) throw new AuthenticationError();

  const subject: AuthorizedStaffUser = {
    id: dbUser.id,
    role: mapLegacyRole(dbUser.role),
    department: (dbUser.department as StaffDepartment | null) ?? null,
    active: dbUser.active ?? true,
  };

  if (!canUserPerform(subject, module, action)) {
    throw new AuthorizationError();
  }

  return subject;
}
