import { History } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditTimeline } from "@/components/crm/audit-log/Timeline";
import { getAuditLogByEntity } from "@/actions/crm/audit-log/get-audit-log-by-entity";

export function ChangeHistoryPanel({
  title = "Change History",
  entityType,
  entityId,
  initialData,
  role,
}: {
  title?: string;
  entityType: string;
  entityId: string;
  initialData: Awaited<ReturnType<typeof getAuditLogByEntity>>;
  role?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4" aria-hidden="true" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <AuditTimeline
          entityType={entityType}
          entityId={entityId}
          initialData={initialData}
          role={role}
        />
      </CardContent>
    </Card>
  );
}
