import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, AlertTriangle, CheckCircle2, Clock, Database, XCircle } from "lucide-react";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { getSystemHealth } from "@/actions/admin/system/get-system-health";
import Container from "../../components/ui/Container";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BusinessTimezoneForm } from "./_components/BusinessTimezoneForm";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";

export const dynamic = "force-dynamic";

export default async function SystemHealthPage() {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) redirect("/sign-in");
    if (e instanceof AuthorizationError) {
      return (
        <Container title="System Health" description="Administrator access required">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Only administrators can view system health diagnostics.
          </div>
        </Container>
      );
    }
    throw e;
  }

  const result = await getSystemHealth();
  if (!result.ok) {
    return (
      <Container title="System Health" description="Database connectivity, migrations, and runtime checks.">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {result.error}
        </div>
      </Container>
    );
  }

  const { report } = result;
  const migrationBadge =
    report.migrations.state === "ok"
      ? { label: "Up to date", className: "bg-emerald-100 text-emerald-800" }
      : report.migrations.state === "pending" || report.migrations.state === "missingTable"
      ? { label: "Pending", className: "bg-amber-100 text-amber-800" }
      : { label: "Error", className: "bg-red-100 text-red-800" };

  return (
    <Container
      title="System Health"
      description="Live database connectivity, Prisma migration status, business timezone, and environment readiness."
    >
      <div className="space-y-6 overflow-x-hidden">
        <div className="flex justify-end">
          <HelpDrawer guide={TAB_HELP_GUIDES.systemHealth} />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Database Connection */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Database className="h-4 w-4" aria-hidden="true" />
                  Database Connection
                </CardTitle>
                <CardDescription>Checked {new Date(report.checkedAt).toLocaleString("en-IN")}</CardDescription>
              </div>
              {report.database.connected ? (
                <Badge className="bg-emerald-100 text-emerald-800">Connected</Badge>
              ) : (
                <Badge className="bg-red-100 text-red-800">Disconnected</Badge>
              )}
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {report.database.connected ? (
                <>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Database name</span>
                    <span className="font-mono">{report.database.databaseName ?? "—"}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">Latency</span>
                    <span className="font-mono">{report.database.latencyMs ?? "—"} ms</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-muted-foreground">pgvector extension</span>
                    <span>
                      {report.database.pgVectorInstalled ? (
                        <Badge className="bg-emerald-100 text-emerald-800">Installed</Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-800">Missing</Badge>
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  {report.database.errorMessage || "Unable to connect to PostgreSQL."}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Migrations Summary */}
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                  Prisma Migrations
                </CardTitle>
                <CardDescription>
                  {report.migrations.appliedCount} applied / {report.migrations.repoCount} in repository
                </CardDescription>
              </div>
              <Badge className={migrationBadge.className}>{migrationBadge.label}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-xs text-muted-foreground">{report.migrations.message}</p>

              {report.migrations.failed.length > 0 ? (
                <div className="rounded-md border border-red-200 bg-red-50 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-red-900">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Failed Migrations ({report.migrations.failed.length})
                  </p>
                  <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-red-800 break-all">
                    {report.migrations.failed.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {report.migrations.pending.length > 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Pending Migrations ({report.migrations.pending.length})
                  </p>
                  <ul className="mt-1.5 max-h-48 space-y-1 overflow-y-auto font-mono text-[11px] text-amber-900 break-all">
                    {report.migrations.pending.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {report.migrations.state === "ok" ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Schema history matches repository migrations.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Business Timezone */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Business Timezone
            </CardTitle>
            <CardDescription>
              Today ({report.timezone.todayDateKey}) window in UTC:{" "}
              <span className="font-mono text-xs">
                {report.timezone.todayStartUtc} → {report.timezone.todayEndUtc}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BusinessTimezoneForm initialTimeZone={report.timezone.timeZone} />
          </CardContent>
        </Card>

        {/* Environment Flags (booleans only, never secret values) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Environment Configuration</CardTitle>
            <CardDescription>
              Presence check only — secret values are never displayed or logged.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {report.envChecks.map((item) => (
                <div
                  key={item.name}
                  className="flex items-start justify-between gap-2 rounded-md border p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-semibold break-all">{item.name}</p>
                    <p className="mt-0.5 text-muted-foreground">{item.note}</p>
                  </div>
                  <Badge
                    className={
                      item.configured
                        ? "shrink-0 bg-emerald-100 text-emerald-800"
                        : item.required
                        ? "shrink-0 bg-red-100 text-red-800"
                        : "shrink-0 bg-slate-100 text-slate-700"
                    }
                  >
                    {item.configured ? "Set" : item.required ? "Missing" : "Optional"}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3 text-xs">
          <Link href="/dashboard" className="text-primary hover:underline">
            ← Back to Dashboard
          </Link>
          <Link href="/admin/settings" className="text-primary hover:underline">
            Admin Settings →
          </Link>
        </div>
      </div>
    </Container>
  );
}
