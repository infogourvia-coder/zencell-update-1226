"use client";

import * as React from "react";
import Image from "next/image";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";
import getDashboardMenuItem from "./menu-items/Dashboard";
import getCrmMenuItem from "./menu-items/Crm";
import getManufacturingMenuItem from "./menu-items/Manufacturing";
import getCmsMenuItem from "./menu-items/Cms";
import getReportsMenuItem from "./menu-items/Reports";
import getAdministrationMenuItem from "./menu-items/Administration";
import getCampaignsMenuItem from "./menu-items/Campaigns";

interface User {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string | null;
  userStatus?: string;
  userLanguage?: string;
  lastLoginAt?: Date;
}

interface Session {
  user: User;
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  dict: any;
  session: Session;
}

export function AppSidebar({
  dict,
  session,
  ...props
}: AppSidebarProps) {
  const { state } = useSidebar();
  const isExpanded = state === "expanded";

  const role = session?.user?.role ?? undefined;
  const navItems = [
    getDashboardMenuItem({ title: dict?.dashboard || "Dashboard" }),
    getCrmMenuItem({ localizations: dict.crm, role }),
    getManufacturingMenuItem(),
    ...(role === "admin" || role === "manager" ? [getCmsMenuItem()] : []),
    getCampaignsMenuItem({
      localizations: {
        title: "Campaigns",
        campaigns: "All Campaigns",
        templates: "Templates",
        targets: "Targets",
        targetLists: "Target Lists",
      },
    }),
    getReportsMenuItem({ title: dict?.reports || "Reports" }),
  ];

  // Administration: admin users only
  if (session?.user?.role === "admin") {
    navItems.push(
      getAdministrationMenuItem({ title: dict?.settings || "Administration" }),
    );
  }

  // Prepare user data for NavUser component
  const userData = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    avatar: session.user.image,
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      {/* Header with Logo and Branding */}
      <SidebarHeader>
        <div
          className={cn(
            "flex items-center py-2",
            isExpanded ? "gap-x-3 px-1" : "justify-center",
          )}
        >
          <div
            className={cn(
              "flex-shrink-0 overflow-hidden rounded-md bg-white/95 p-1 shadow-sm ring-1 ring-sidebar-border",
              isExpanded ? "h-10 w-10" : "h-9 w-9",
            )}
          >
            <Image
              src="/zencell-logo.png"
              alt="Zencell logo"
              width={40}
              height={40}
              className="h-full w-full object-contain"
              priority
            />
          </div>

          <div
            className={cn(
              "origin-left overflow-hidden whitespace-nowrap transition-all",
              !isExpanded ? "w-0 opacity-0" : "w-auto opacity-100",
            )}
          >
            <h1 className="text-sm font-semibold leading-tight text-sidebar-foreground">
              {process.env.NEXT_PUBLIC_APP_NAME || "Zencell CRM"}
            </h1>
            <p className="text-[11px] text-sidebar-foreground/70">Healthcare CRM</p>
          </div>
        </div>
      </SidebarHeader>

      {/* Main Content - Navigation */}
      <SidebarContent>
        {/* NavMain component with all enabled module navigation items */}
        <NavMain items={navItems} dict={dict} />
      </SidebarContent>

      {/* Footer with NavUser and Build Version */}
      <SidebarFooter>
        {/* Task 3.1: NavUser component with user profile and actions */}
        <NavUser user={userData} />
      </SidebarFooter>

      {/* Rail for toggling sidebar on desktop */}
      <SidebarRail />
    </Sidebar>
  );
}
