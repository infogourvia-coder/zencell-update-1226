import Link from "next/link";
import { listUpcomingFollowUps } from "@/actions/crm/follow-ups";
import Container from "../../components/ui/Container";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { HelpDrawer } from "@/components/shared/HelpDrawer";

export const dynamic = "force-dynamic";

export default async function FollowUpsPage() {
  const res = await listUpcomingFollowUps();

  return (
    <Container
      title="Follow-ups"
      description="Unified upcoming follow-ups across enquiries, leads, opportunities, quotations, and tasks."
    >
      <div className="space-y-4 overflow-x-hidden">
        <div className="flex justify-end">
          <HelpDrawer
            guide={{
              title: "Follow-ups",
              purpose: "Shows every scheduled CRM follow-up date and open task sorted by due date.",
              whoUsesIt: "Sales reps, Managers, and Admins.",
              nextStep: "Open any item to log a note, update the follow-up date, or advance the record.",
            }}
          />
        </div>
        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 4 follow-up columns are pending database migration.
          </div>
        ) : null}
        <ResponsiveDataList
          rows={res.data}
          getRowKey={(r) => r.id}
          error={res.state === "error" ? res.error || "Unable to load follow-ups." : null}
          emptyTitle="No upcoming follow-ups"
          emptyDescription="Set follow-up dates on enquiries, leads, opportunities, quotations, or tasks."
          columns={[
            { key: "kind", header: "Module", render: (r) => <StatusBadge label={r.kind} tone="info" /> },
            {
              key: "title",
              header: "Record",
              render: (r) => (
                <Link href={r.href} className="font-semibold text-primary hover:underline">
                  {r.title}
                </Link>
              ),
            },
            { key: "due", header: "Due Date", render: (r) => new Date(r.dueDate).toLocaleDateString("en-IN") },
            { key: "owner", header: "Owner", render: (r) => r.ownerName },
            { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          ]}
          renderCard={(r) => (
            <div className="space-y-1.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <Link href={r.href} className="font-semibold text-primary hover:underline">
                  {r.title}
                </Link>
                <StatusBadge label={r.kind} tone="info" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Due {new Date(r.dueDate).toLocaleDateString("en-IN")} • {r.ownerName}</span>
                <StatusBadge status={r.status} />
              </div>
            </div>
          )}
        />
      </div>
    </Container>
  );
}
