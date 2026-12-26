import Link from "next/link";
import { getSession } from "@/lib/auth-server";
import { listApprovalImportLogs, listApprovalsAdmin } from "@/actions/cms/approvals";
import Container from "../../../components/ui/Container";
import { ApprovalsAdmin } from "./ApprovalsAdmin";

export default async function WebsiteApprovalsAdminPage() {
  const [session, res, logs] = await Promise.all([
    getSession(),
    listApprovalsAdmin(),
    listApprovalImportLogs(),
  ]);
  const isAdmin = session?.user?.role === "admin";

  return (
    <Container
      title="Product Approval List"
      description="Manage verified approvals shown at /approvals with bulk Excel import, Select All, and bulk approval workflow."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Need to upload, replace, hide, or delete certificate cards or plant photos?
        </span>
        <Link
          href="/admin/website/settings#certificates"
          className="font-semibold text-primary underline underline-offset-4"
        >
          Manage Certificates &amp; Photos →
        </Link>
      </div>
      <ApprovalsAdmin
        initial={(res.data ?? []) as any[]}
        importLogs={(logs ?? []).map((l: any) => ({
          ...l,
          uploaded_at: new Date(l.uploaded_at).toISOString(),
        }))}
        isAdmin={isAdmin}
        migrationRequired={Boolean(res.migrationRequired)}
      />
    </Container>
  );
}
