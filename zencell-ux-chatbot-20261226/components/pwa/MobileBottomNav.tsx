"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckSquare, Home, Inbox, Menu, Package } from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";

const ITEMS = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Orders", href: "/crm/orders", icon: Package },
  { label: "Tasks", href: "/crm/tasks", icon: CheckSquare },
  { label: "Enquiries", href: "/crm/enquiries", icon: Inbox },
];

export function MobileBottomNav() {
  const pathname = usePathname() || "";
  const { toggleSidebar } = useSidebar();

  return (
    <nav
      aria-label="Mobile CRM navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 backdrop-blur md:hidden"
    >
      {ITEMS.map(({ label, href, icon: Icon }) => {
        const active = pathname.includes(href);
        return (
          <Link
            key={href}
            href={href}
            className={[
              "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium",
              active ? "text-orange-600" : "text-muted-foreground",
            ].join(" ")}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={toggleSidebar}
        className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium text-muted-foreground"
      >
        <Menu className="h-5 w-5" />
        <span>More</span>
      </button>
    </nav>
  );
}
