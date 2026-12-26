import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  Building2,
  CalendarClock,
  ClipboardList,
  Coins,
  Globe,
  MapPinned,
  MessageSquare,
  Settings,
  SlidersHorizontal,
  Timer,
  Users,
  Workflow,
} from "lucide-react";
import { getSession } from "@/lib/auth-server";
import Container from "../../components/ui/Container";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SETTINGS_SECTIONS = [
  {
    title: "Company Profile & Website",
    desc: "Brand name, logo, contact details, business hours, header/footer menus, SEO defaults, and tracking keys.",
    href: "/admin/website/settings",
    icon: Building2,
  },
  {
    title: "Staff & Departments",
    desc: "Manage users, roles, departments (RM, PM, Production, QC, QA, Dispatch, Sales, Accounts), WhatsApp numbers, and Excel import.",
    href: "/admin/users",
    icon: Users,
  },
  {
    title: "Stages, Owners & Task Due Times",
    desc: "Configure manufacturing workflow stages (RM/PM → Production → QC → QA → Dispatch), default/backup owners, and SLA due times.",
    href: "/admin/workflow-settings",
    icon: Workflow,
  },
  {
    title: "WhatsApp Message Templates",
    desc: "Edit Hindi & English click-to-send (wa.me) templates per department and event.",
    href: "/admin/whatsapp-templates",
    icon: MessageSquare,
  },
  {
    title: "Escalation & Timing Rules",
    desc: "Configure follow-up cadence, silence kill rule, care check-ins, and renewal windows.",
    href: "/admin/funnel-settings",
    icon: Timer,
  },
  {
    title: "Currencies (Default INR ₹)",
    desc: "Manage enabled currencies, default currency (INR ₹), and exchange rates.",
    href: "/admin/currencies",
    icon: Coins,
  },
  {
    title: "Territories",
    desc: "Manage PCD pharma franchise state/district availability (Available, Reserved, Allotted).",
    href: "/admin/territories",
    icon: MapPinned,
  },
  {
    title: "Enquiry Stages & Routing",
    desc: "Configure enquiry pipeline stages and automatic owner assignment rules by type or state.",
    href: "/admin/enquiry-settings",
    icon: SlidersHorizontal,
  },
  {
    title: "CRM Lookups",
    desc: "Industries, contact types, lead sources/statuses/types, opportunity types, and sales stages.",
    href: "/admin/crm-settings",
    icon: Settings,
  },
  {
    title: "Calendar Integration",
    desc: "Calendly webhook settings for booked-call capture.",
    href: "/admin/calendar-settings",
    icon: CalendarClock,
  },
  {
    title: "Website CMS",
    desc: "Pages, products, blog, FAQs, landing pages, and media library.",
    href: "/admin/website",
    icon: Globe,
  },
  {
    title: "System Health & Timezone",
    desc: "Verify PostgreSQL connection, pending Prisma migrations, pgvector extension, and business timezone (default Asia/Kolkata).",
    href: "/admin/health",
    icon: Activity,
  },
  {
    title: "Dropdowns & Number Series",
    desc: "Configure dropdown options (deactivate instead of delete when in use) and document numbering prefixes (QT, SO, PO, GRN, BTH, DSP).",
    href: "/admin/config",
    icon: SlidersHorizontal,
  },
  {
    title: "Email Services & Audit Log",
    desc: "System email provider settings and full history of CRM changes.",
    href: "/admin/services",
    icon: ClipboardList,
    secondaryHref: "/admin/audit-log",
    secondaryLabel: "View Audit Log",
  },
];

export default async function UnifiedSettingsPage() {
  const session = await getSession();
  if (!session?.user) redirect("/sign-in");
  if (session.user.role !== "admin") {
    return (
      <Container title="Settings" description="Administrator access required">
        <p className="text-sm text-muted-foreground">
          Only administrators can view or modify workspace settings.
        </p>
      </Container>
    );
  }

  return (
    <Container
      title="Settings"
      description="Central admin configuration for ZenCell CRM & CMS."
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SETTINGS_SECTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.href} className="flex flex-col justify-between transition-colors hover:border-primary/40">
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-base">
                      <Link href={item.href} className="hover:underline">
                        {item.title}
                      </Link>
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs leading-5">
                      {item.desc}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <div className="flex flex-wrap items-center gap-3 px-6 pb-5 text-xs font-medium">
                <Link href={item.href} className="text-primary hover:underline">
                  Open →
                </Link>
                {item.secondaryHref ? (
                  <Link href={item.secondaryHref} className="text-muted-foreground hover:text-primary hover:underline">
                    {item.secondaryLabel} →
                  </Link>
                ) : null}
              </div>
            </Card>
          );
        })}
      </div>
    </Container>
  );
}
