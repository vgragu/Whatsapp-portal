"use client";

import * as React from "react";
import {
  BarChart3,
  BotIcon,
  Command,
  Contact,
  GalleryVerticalEnd,
  Home,
  LayoutTemplateIcon,
  List,
  MessagesSquare,
  Nfc,
  Radio,
  Settings,
  Users,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { NavUser } from "@/components/nav-user";
import { TeamSwitcher } from "@/components/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarGroup,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavBots } from "./nav-bots";
import { useEffect, useState } from "react";
import axios from "axios";
import { useTenantStore } from "@/app/store/tenantStore";
import { useAuthStore } from "@/app/store/useAuthStore";
import { BotDisplay } from "./BotBuilder/BotDisplay";
import { useSelectedBotStore } from "@/app/store/useSelectedBotStore";
import api from "@/lib/api";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const pathParts = pathname.split("/");
  const { setSelectedTenant } = useTenantStore();
  const { setOpen } = useSidebar();
  const [teams, setTeams] = useState<any[]>([]);
  const { selectedBot } = useSelectedBotStore();

  // Auth Store
  const user = useAuthStore((state) => state.user);

  const botId =
    pathParts.length > 2 && pathParts[1] === "bots" && pathParts[2] !== "create"
      ? pathParts[2]
      : null;

  useEffect(() => {
    async function fetchTeams() {
      try {
        const res = await api.get(`${process.env.NEXT_PUBLIC_API_URL}/tenants`);
        const tenantData = res.data;
        const formattedTeams = tenantData.map((tenant: any) => ({
          id: tenant.id,
          businessId: tenant.businessId,
          name: tenant.name,
          logo: GalleryVerticalEnd,
          plan: "Enterprise",
        }));

        setTeams(formattedTeams);

        // Only set default if no tenant is selected or if the selected tenant is not in the list
        const currentTenant = useTenantStore.getState().selectedTenant;
        if (tenantData.length > 0) {
          if (
            !currentTenant ||
            !tenantData.find((t: any) => t.id === currentTenant.id)
          ) {
            const firstTenant = tenantData[0];
            setSelectedTenant({
              id: firstTenant.id,
              businessId: firstTenant.businessId,
              name: firstTenant.name,
            });
          }
        }
      } catch (err) {
        console.error("Failed to fetch teams", err);
      }
    }
    fetchTeams();
  }, [setSelectedTenant]);

  useEffect(() => {
    setOpen(!botId);
  }, [botId, setOpen]);

  // Define all navigation items with their required permissions
  // ADMIN gets everything naturally if we logic it right, or we list it explicitly
  const allMainNavItems = [
    {
      title: "Dashboard",
      url: "/",
      icon: List,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Contacts",
      url: "/contacts",
      icon: Contact,
      roles: ["ADMIN", "MANAGER", "AGENT"],
    },
    {
      title: "Bots",
      url: "/bots",
      icon: BotIcon,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Templates",
      url: "/template",
      icon: LayoutTemplateIcon,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Conversations",
      url: "/twoway",
      icon: MessagesSquare,
      roles: ["ADMIN", "MANAGER", "AGENT", "PRESALES", "SALES"],
    },
    {
      title: "Campaigns",
      url: "/campaigns",
      icon: Radio,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Broadcasts",
      url: "/broadcast",
      icon: Radio,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Triggers",
      url: "/triggers",
      icon: Nfc,
      roles: ["ADMIN", "MANAGER"],
    },
    {
      title: "Users",
      url: "/system-users",
      icon: Users,
      roles: ["ADMIN", "MANAGER"],
    },
  ];

  // Filter items based on user role
  const filteredMainNav = allMainNavItems.filter((item) => {
    if (!user) return false;
    // Admin sees everything
    if (user.role === "ADMIN") return true;
    return item.roles.includes(user.role);
  });

  const botNav = [
    { title: "Overview", url: `/bots/${botId}`, icon: Home },
    { title: "Builder", url: `/bots/${botId}/builder`, icon: Command },
    { title: "Analytics", url: `/bots/${botId}/analytics`, icon: BarChart3 },
    { title: "Settings", url: `/bots/${botId}/settings`, icon: Settings },
  ];

  return (
    <>
      <Sidebar collapsible="icon" {...props}>
        <SidebarHeader>
          {teams.length > 0 && <TeamSwitcher teams={teams} />}
        </SidebarHeader>

        <SidebarContent>
          <NavBots items={filteredMainNav} />
        </SidebarContent>

        <SidebarFooter>
          {user && (
            <NavUser
              user={{
                name: user.name || "User",
                email: user.email || "",
                avatar: "/avatars/shadcn.jpg", // You might want to get this from user object if available
              }}
            />
          )}
        </SidebarFooter>
      </Sidebar>

      {botId && (
        <SidebarGroup className="w-64 bg-sidebar/50 border-l backdrop-blur-sm">
          <SidebarHeader>
            {selectedBot && <BotDisplay bot={selectedBot} />}
          </SidebarHeader>

          <SidebarGroupContent>
            <NavBots items={botNav} />
          </SidebarGroupContent>
        </SidebarGroup>
      )}
    </>
  );
}
