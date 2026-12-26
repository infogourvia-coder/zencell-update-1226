"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Activity, Users, Settings, SlidersHorizontal, ClipboardList, Coins, CalendarClock, MapPinned, Workflow, Globe } from "lucide-react";

const navItems = [
  { label: "Settings",     href: "/admin/settings",     icon: Settings },
  { label: "System Health", href: "/admin/health",      icon: Activity },
  { label: "Users",        href: "/admin/users",        icon: Users },
  { label: "Services",     href: "/admin/services",     icon: Settings },
  { label: "CRM Settings", href: "/admin/crm-settings", icon: SlidersHorizontal },
  { label: "Enquiry Settings", href: "/admin/enquiry-settings", icon: Workflow },
  { label: "Workflow Settings", href: "/admin/workflow-settings", icon: Workflow },
  { label: "Config & Series", href: "/admin/config", icon: SlidersHorizontal },
  { label: "WhatsApp Templates", href: "/admin/whatsapp-templates", icon: Settings },
  { label: "Territories",  href: "/admin/territories",  icon: MapPinned },
  { label: "Funnel Settings", href: "/admin/funnel-settings", icon: SlidersHorizontal },
  { label: "Calendar Settings", href: "/admin/calendar-settings", icon: CalendarClock },
  { label: "Website CMS",  href: "/admin/website",      icon: Globe },
  { label: "Audit Log",    href: "/admin/audit-log",    icon: ClipboardList },
  { label: "Currencies",   href: "/admin/currencies",   icon: Coins },
];

export function AdminSidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        Admin
      </p>
      {navItems.map(({ label, href, icon: Icon }) => {
        const isActive = pathname.includes(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
