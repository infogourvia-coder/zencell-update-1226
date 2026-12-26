import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  Clock,
  Contact,
  FileSignature,
  FileText,
  FolderKanban,
  Handshake,
  Inbox,
  Megaphone,
  PackageCheck,
  ShieldAlert,
  Target,
  UserPlus,
  Users,
} from "lucide-react";

import Container from "../components/ui/Container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth-server";
import { getAccountsCount } from "@/actions/dashboard/get-accounts-count";
import { getActiveUsersCount } from "@/actions/dashboard/get-active-users-count";
import { getBoardsCount } from "@/actions/dashboard/get-boards-count";
import { getCampaignsCount } from "@/actions/dashboard/get-campaigns-count";
import { getContactCount } from "@/actions/dashboard/get-contacts-count";
import { getContractsCount } from "@/actions/dashboard/get-contracts-count";
import { getDocumentsCount } from "@/actions/dashboard/get-documents-count";
import { getLeadsCount } from "@/actions/dashboard/get-leads-count";
import { getOpportunitiesCount } from "@/actions/dashboard/get-opportunities-count";
import { getTargetsCount } from "@/actions/dashboard/get-targets-count";
import { getTasksCount } from "@/actions/dashboard/get-tasks-count";
import {
  getManagementOverview,
  getMyTodayTasksCount,
} from "@/actions/dashboard/get-management-overview";
import { EscalateTaskButton } from "./_components/EscalateTaskButton";

const DashboardPage = async () => {
  const session = await getSession();
  const role = session?.user?.role ?? "user";
  const isManagerOrAdmin = role === "admin" || role === "manager";

  // Staff home: focused on "My tasks today" with big mobile-friendly actions
  if (!isManagerOrAdmin) {
    const myTasks = await getMyTodayTasksCount();
    return (
      <Container title="My Tasks Today" description="Simple daily view for your assigned work.">
        <div className="max-w-xl space-y-4">
          {myTasks.state === "error" ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              {myTasks.errorMessage || "Unable to load your tasks. Please contact an administrator."}
            </div>
          ) : null}
          {myTasks.state === "migrationRequired" ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Order task tables are pending database migration.
            </div>
          ) : null}
          <Card className="border-[#0B1F3A]/10 bg-white shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-[#0B1F3A]">
                Open Tasks Assigned to You
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-4xl font-bold text-[#0B1F3A]">
                {myTasks.state === "ok" ? myTasks.count ?? 0 : "—"}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Button asChild className="h-12 bg-[#F26522] text-white hover:bg-[#e65a1f]">
                  <Link href="/crm/tasks">Accept Tasks</Link>
                </Button>
                <Button asChild variant="outline" className="h-12 border-[#0B1F3A]/30 text-[#0B1F3A]">
                  <Link href="/crm/tasks">Mark Done</Link>
                </Button>
                <Button asChild variant="outline" className="h-12 border-red-300 text-red-700 hover:bg-red-50">
                  <Link href="/crm/tasks">Report Problem</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/crm/tracking"
              className="rounded-lg border border-[#0B1F3A]/10 bg-white p-4 text-sm font-medium text-[#0B1F3A] transition-colors hover:bg-[#F8FAFC]"
            >
              Where is my product? →
            </Link>
            <Link
              href="/crm/messages"
              className="rounded-lg border border-[#0B1F3A]/10 bg-white p-4 text-sm font-medium text-[#0B1F3A] transition-colors hover:bg-[#F8FAFC]"
            >
              Messages to send →
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  const t = await getTranslations("DashboardPage");

  const overview = await getManagementOverview();

  let summaryErrorMessage: string | null = null;
  let accounts: number | null = null;
  let contacts: number | null = null;
  let leads: number | null = null;
  let opportunities: number | null = null;
  let contracts: number | null = null;
  let projects: number | null = null;
  let tasks: number | null = null;
  let documents: number | null = null;
  let campaigns: number | null = null;
  let targets: number | null = null;
  let activeUsers: number | null = null;

  try {
    [
      accounts,
      contacts,
      leads,
      opportunities,
      contracts,
      projects,
      tasks,
      documents,
      campaigns,
      targets,
      activeUsers,
    ] = await Promise.all([
      getAccountsCount(),
      getContactCount(),
      getLeadsCount(),
      getOpportunitiesCount(),
      getContractsCount(),
      getBoardsCount(),
      getTasksCount(),
      getDocumentsCount(),
      getCampaignsCount(),
      getTargetsCount(),
      getActiveUsersCount(),
    ]);
  } catch (err) {
    console.error("[DASHBOARD_SUMMARY_COUNTS]", err);
    summaryErrorMessage = "Unable to load CRM summary counts. Check database connectivity and server logs.";
  }

  const overviewHasError = overview.state === "error";
  const overviewDisplay = (val: number) => (overview.state === "ok" ? val : "—");

  const todayCards = [
    {
      label: "Overdue Tasks",
      value: overviewDisplay(overview.today.overdueTasksCount),
      href: "/crm/tasks",
      icon: Clock,
      tone: overview.state === "ok" && overview.today.overdueTasksCount > 0 ? "border-red-200 bg-red-50/70" : "border-[#0B1F3A]/10 bg-white",
      badge: overview.state !== "ok" ? "Unavailable" : overview.today.overdueTasksCount > 0 ? "Action Needed" : "Clear",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : overview.today.overdueTasksCount > 0 ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800",
    },
    {
      label: "Blocked Orders",
      value: overviewDisplay(overview.today.blockedOrdersCount),
      href: "/crm/tracking",
      icon: AlertTriangle,
      tone: overview.state === "ok" && overview.today.blockedOrdersCount > 0 ? "border-amber-200 bg-amber-50/70" : "border-[#0B1F3A]/10 bg-white",
      badge: overview.state !== "ok" ? "Unavailable" : overview.today.blockedOrdersCount > 0 ? "Blocked" : "On Track",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : overview.today.blockedOrdersCount > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800",
    },
    {
      label: "QC Holds",
      value: overviewDisplay(overview.today.qcHoldsCount),
      href: "/crm/orders",
      icon: ShieldAlert,
      tone: overview.state === "ok" && overview.today.qcHoldsCount > 0 ? "border-red-200 bg-red-50/70" : "border-[#0B1F3A]/10 bg-white",
      badge: overview.state !== "ok" ? "Unavailable" : overview.today.qcHoldsCount > 0 ? "Hold" : "Clear",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : overview.today.qcHoldsCount > 0 ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800",
    },
    {
      label: "Ready to Dispatch",
      value: overviewDisplay(overview.today.readyToDispatchCount),
      href: "/crm/orders",
      icon: PackageCheck,
      tone: "border-emerald-200 bg-emerald-50/50",
      badge: overview.state !== "ok" ? "Unavailable" : "QA Released",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : "bg-emerald-100 text-emerald-800",
    },
    {
      label: "Uncontacted Enquiries",
      value: overviewDisplay(overview.today.uncontactedEnquiriesCount),
      href: "/crm/enquiries",
      icon: Inbox,
      tone: overview.state === "ok" && overview.today.uncontactedEnquiriesCount > 0 ? "border-orange-200 bg-orange-50/60" : "border-[#0B1F3A]/10 bg-white",
      badge: overview.state !== "ok" ? "Unavailable" : overview.today.uncontactedEnquiriesCount > 0 ? "Follow Up" : "Caught Up",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : overview.today.uncontactedEnquiriesCount > 0 ? "bg-orange-100 text-orange-900" : "bg-emerald-100 text-emerald-800",
    },
    {
      label: "Today's Enquiries",
      value: overviewDisplay(overview.today.todayEnquiriesCount),
      href: "/crm/enquiries",
      icon: Inbox,
      tone: "border-[#0B1F3A]/10 bg-white",
      badge: overview.timezone,
      badgeClass: "bg-slate-100 text-slate-700",
    },
    {
      label: "POs to Review",
      value: overviewDisplay(overview.today.pendingPosCount),
      href: "/crm/incoming-pos",
      icon: FileText,
      tone: "border-[#0B1F3A]/10 bg-white",
      badge: overview.state !== "ok" ? "Unavailable" : overview.today.pendingPosCount > 0 ? "Review" : "None",
      badgeClass: overview.state !== "ok" ? "bg-slate-100 text-slate-700" : overview.today.pendingPosCount > 0 ? "bg-[#0B1F3A] text-white" : "bg-slate-100 text-slate-700",
    },
  ];

  const kpiCards = [
    {
      label: "Enquiry Response Time",
      value: overview.state === "ok" && overview.metrics.avgEnquiryResponseHours != null ? `${overview.metrics.avgEnquiryResponseHours}h` : "—",
      hint: "Avg hours to first note",
    },
    {
      label: "Enquiry Conversion",
      value: overview.state === "ok" ? `${overview.metrics.enquiryConversionPct}%` : "—",
      hint: "Won or converted to order",
    },
    {
      label: "On-Time Dispatch",
      value: overview.state === "ok" ? `${overview.metrics.onTimeDispatchPct}%` : "—",
      hint: "Dispatched on or before due date",
    },
    {
      label: "QC Failure Rate",
      value: overview.state === "ok" ? `${overview.metrics.qcFailureRatePct}%` : "—",
      hint: "QC blocks / holds",
    },
    {
      label: "Repeat Orders",
      value: overview.state === "ok" ? `${overview.metrics.repeatOrdersPct}%` : "—",
      hint: "Accounts with >1 order",
    },
  ];

  const summaryCards = [
    { key: "accounts", value: accounts ?? "—", href: "/crm/accounts", icon: Building2 },
    { key: "contacts", value: contacts ?? "—", href: "/crm/contacts", icon: Contact },
    { key: "leads", value: leads ?? "—", href: "/crm/leads", icon: UserPlus },
    { key: "opportunities", value: opportunities ?? "—", href: "/crm/opportunities", icon: Handshake },
    { key: "contracts", value: contracts ?? "—", href: "/crm/contracts", icon: FileSignature },
    { key: "projects", value: projects ?? "—", href: "/projects", icon: FolderKanban },
    { key: "tasks", value: tasks ?? "—", href: "/projects/tasks", icon: CheckSquare },
    { key: "documents", value: documents ?? "—", href: "/documents", icon: FileText },
    { key: "campaigns", value: campaigns ?? "—", href: "/campaigns", icon: Megaphone },
    { key: "targets", value: targets ?? "—", href: "/campaigns/targets", icon: Target },
    { key: "activeUsers", value: activeUsers ?? "—", href: "/employees", icon: Users },
  ];

  return (
    <Container title={t("containerTitle")} description="Daily operations, overdue escalations, and business KPIs.">
      <div className="space-y-6 overflow-x-hidden">
        {overviewHasError ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <p className="font-semibold">Unable to load operational metrics</p>
            <p className="mt-1">{overview.errorMessage || "A database error occurred. Check server logs for details."}</p>
            {role === "admin" ? (
              <Link href="/admin/health" className="mt-2 inline-block font-medium underline underline-offset-4">
                Open System Health →
              </Link>
            ) : null}
          </div>
        ) : null}
        {summaryErrorMessage ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {summaryErrorMessage}
          </div>
        ) : null}
        {overview.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Production tracking tables are pending database migration. Run pending Prisma migrations to enable live order metrics.
            {role === "admin" ? (
              <Link href="/admin/health" className="ml-2 font-medium underline underline-offset-4">
                Check System Health →
              </Link>
            ) : null}
          </div>
        ) : null}

        {/* Today's Action Queue */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#0B1F3A]">Today</h2>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" className="bg-[#F26522] text-white hover:bg-[#e65a1f]">
                <Link href="/crm/orders">Orders</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="border-[#0B1F3A]/30 text-[#0B1F3A]">
                <Link href="/crm/tracking">Live Tracking</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="border-[#0B1F3A]/30 text-[#0B1F3A]">
                <Link href="/crm/messages">Messages Queue</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {todayCards.map((c) => {
              const Icon = c.icon;
              return (
                <Link key={c.label} href={c.href} className="block">
                  <Card className={`border transition-colors hover:border-[#F26522]/60 ${c.tone}`}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium text-[#0B1F3A]">{c.label}</CardTitle>
                      <Icon className="h-4 w-4 text-[#F26522]" aria-hidden="true" />
                    </CardHeader>
                    <CardContent className="flex items-center justify-between gap-2">
                      <div className="text-3xl font-bold text-[#0B1F3A]">{c.value}</div>
                      <Badge className={`text-[11px] font-medium ${c.badgeClass}`}>{c.badge}</Badge>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Overdue Tasks Escalation */}
        {overview.today.overdueTasks.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#0B1F3A]">Overdue Tasks (Escalate to Manager Queue)</h2>
            <div className="divide-y rounded-lg border border-[#0B1F3A]/10 bg-white">
              {overview.today.overdueTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/crm/orders/${task.orderId}`} className="font-semibold text-[#0B1F3A] hover:underline">
                        {task.orderNumber}
                      </Link>
                      <Badge variant="outline" className="text-xs">{task.stageLabel}</Badge>
                      <Badge className="bg-red-100 text-red-800 text-xs">Overdue</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {task.assigneeName} • Due {new Date(task.dueAt).toLocaleString("en-IN")}
                      {task.productSummary ? ` • ${task.productSummary}` : ""}
                    </p>
                  </div>
                  <EscalateTaskButton taskId={task.id} />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Performance KPIs */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#0B1F3A]">Key Metrics</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {kpiCards.map((k) => (
              <Card key={k.label} className="border-[#0B1F3A]/10 bg-white">
                <CardHeader className="pb-1">
                  <CardTitle className="text-xs font-medium text-muted-foreground">{k.label}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#0B1F3A]">{k.value}</div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{k.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {overview.metrics.avgHoursPerStage.length > 0 ? (
            <Card className="border-[#0B1F3A]/10 bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-[#0B1F3A]">Average Time per Stage</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {overview.metrics.avgHoursPerStage.map((s) => (
                  <div key={s.stage} className="rounded-md border border-[#0B1F3A]/10 bg-[#F8FAFC] p-3">
                    <div className="text-xs font-medium text-muted-foreground">{s.stageLabel}</div>
                    <div className="mt-1 text-lg font-bold text-[#0B1F3A]">{s.avgHours}h</div>
                    <div className="text-[11px] text-muted-foreground">{s.count} completed</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </section>

        {/* CRM Summary */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-[#0B1F3A]">CRM Summary</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {summaryCards.map(({ key, value, href, icon: Icon }) => (
              <Link key={key} href={href}>
                <Card className="border-[#0B1F3A]/10 bg-white transition-colors hover:bg-[#F8FAFC]">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-xs font-medium text-[#0B1F3A] sm:text-sm">{t(key)}</CardTitle>
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-medium text-[#0B1F3A]">{value}</div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </Container>
  );
};

export default DashboardPage;
