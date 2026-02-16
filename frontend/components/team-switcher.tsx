"use client";

import * as React from "react";
import { ChevronsUpDown, Plus, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { EditTenantModal } from "./tenant/EditTenantModal";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import axios from "axios";
import { useTenantStore } from "@/app/store/tenantStore";
import api from "@/lib/api";
import { useAuthStore } from "@/app/store/useAuthStore";

type User = {
  id: string;
  fullName: string;
};

export function TeamSwitcher({
  teams,
}: {
  teams: {
    id: string;
    businessId: string;
    name: string;
    logo: React.ElementType;
    plan: string;
  }[];
}) {
  const { isMobile } = useSidebar();
  const { selectedTenant, setSelectedTenant } = useTenantStore();

  // Find the team object that matches the selected tenant, or default to the first one
  const initialTeam = selectedTenant
    ? teams.find((t) => t.id === selectedTenant.id) || teams[0]
    : teams[0];

  const [activeTeam, setActiveTeam] = useState(initialTeam);
  const [isOpen, setIsOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<any>(null);

  // Sync activeTeam when selectedTenant changes
  useEffect(() => {
    if (selectedTenant) {
      const match = teams.find((t) => t.id === selectedTenant.id);
      if (match) {
        setActiveTeam(match);
      }
    }
  }, [selectedTenant, teams]);

  const [tenantName, setTenantName] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [displayNumber, setDisplayNumber] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [webhookKey, setWebhookKey] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [company, setCompany] = useState("");
  const [country, setCountry] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"add" | "edit">("add");
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);

  const user = useAuthStore((state) => state.user);
  const isAdminOrManager = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [users, setUsers] = useState<User[]>([]);
  useEffect(() => {
    if (!isAdminOrManager) return;

    const fetchUsers = async () => {
      try {
        const res = await api.get(
          `${process.env.NEXT_PUBLIC_API_URL}/users/allusers`,
        );
        const data = res.data;
        setUsers(data);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      }
    };

    fetchUsers();
  }, [isAdminOrManager]);

  const resetForm = () => {
    setTenantName("");
    setBusinessId("");
    setPhoneNumberId("");
    setDisplayNumber("");
    setAccessToken("");
    setWebhookKey("");
    setAppSecret("");
    setCompany("");
    setCountry("");
    setSelectedUserIds([]);
    setMode("add");
    setEditingTenantId(null);
  };

  const handleEdit = async (id: string) => {
    try {
      const res = await api.get(
        `${process.env.NEXT_PUBLIC_API_URL}/tenants/${id}`,
      );
      const tenant = res.data;
      setTenantName(tenant.name);
      setBusinessId(tenant.businessId);
      setPhoneNumberId(tenant.phoneNumberId);
      setDisplayNumber(tenant.displayNumber);
      setAccessToken(tenant.accessToken || "");
      setWebhookKey(tenant.webhookVerifyKey || "");
      setAppSecret(tenant.appSecret || "");
      setSelectedUserIds(tenant.users?.map((u: any) => u.id) || []);
      setEditingTenantId(id);
      setMode("edit");
      setIsOpen(true);
    } catch (error) {
      console.error("Error fetching tenant for edit:", error);
      alert("Failed to fetch tenant details");
    }
  };

  const handleSubmit = async () => {
    const payload: any = {
      name: tenantName,
      businessId,
      phoneNumberId,
      displayNumber,
      company,
      country,
      users: selectedUserIds,
    };

    if (accessToken) payload.accessToken = accessToken;
    if (webhookKey) payload.webhookVerifyKey = webhookKey;
    if (appSecret) payload.appSecret = appSecret;

    try {
      let res;
      if (mode === "edit" && editingTenantId) {
        res = await api.patch(
          `${process.env.NEXT_PUBLIC_API_URL}/tenants/${editingTenantId}`,
          payload,
        );
      } else {
        res = await api.post(
          `${process.env.NEXT_PUBLIC_API_URL}/tenants`,
          payload,
        );
      }

      if (res && (res.status === 201 || res.status === 200)) {
        setIsOpen(false);
        resetForm();
        alert(`Tenant ${mode === "edit" ? "updated" : "added"} successfully`);
        window.location.reload(); // Refresh to update the list
      } else {
        alert(`Failed to ${mode === "edit" ? "update" : "add"} tenant`);
      }
    } catch (error: any) {
      console.error(
        `Error ${mode === "edit" ? "updating" : "creating"} tenant:`,
        error,
      );
      const message =
        error.response?.data?.message ||
        error.message ||
        "Something went wrong";
      alert(message);
    }
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                  <activeTeam.logo className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {activeTeam.name}
                  </span>
                  <span className="truncate text-xs">{activeTeam.plan}</span>
                </div>
                <ChevronsUpDown className="ml-auto" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              align="start"
              side={isMobile ? "bottom" : "right"}
              sideOffset={4}
            >
              <DropdownMenuLabel className="text-muted-foreground text-xs">
                Teams
              </DropdownMenuLabel>
              {teams.map((team, index) => (
                <DropdownMenuItem
                  key={team.name}
                  className="gap-2 p-2 flex justify-between items-center group/item"
                >
                  <div
                    className="flex items-center gap-2 flex-1 cursor-pointer"
                    onClick={() => {
                      setActiveTeam(team);
                      setSelectedTenant({
                        id: team.id,
                        businessId: team.businessId,
                        name: team.name,
                      });
                    }}
                  >
                    <div className="flex size-6 items-center justify-center rounded-md border">
                      <team.logo className="size-3.5 shrink-0" />
                    </div>
                    {team.name}
                  </div>
                  {isAdminOrManager && (
                    <div
                      className="p-1 hover:bg-sidebar-accent rounded-md cursor-pointer opacity-0 group-hover/item:opacity-100 transition-opacity"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEdit(team.id);
                      }}
                    >
                      <Settings className="size-4 text-muted-foreground" />
                    </div>
                  )}
                  <DropdownMenuShortcut>⌘{index + 1}</DropdownMenuShortcut>
                </DropdownMenuItem>
              ))}
              {isAdminOrManager && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="gap-2 p-2"
                    onClick={() => setIsOpen(true)}
                  >
                    <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                      <Plus className="size-4" />
                    </div>
                    <div className="text-muted-foreground font-medium">
                      Add New Account
                    </div>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{mode === "edit" ? "Edit" : "Add"} Tenant</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <Input
              placeholder="Tenant Name"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
            />
            <Input
              placeholder="Business ID"
              value={businessId}
              onChange={(e) => setBusinessId(e.target.value)}
            />
            <Input
              placeholder="Phone Number ID"
              value={phoneNumberId}
              onChange={(e) => setPhoneNumberId(e.target.value)}
            />
            <Input
              placeholder="Display Number"
              value={displayNumber}
              onChange={(e) => setDisplayNumber(e.target.value)}
            />
            <Input
              placeholder="Access Token"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
            />
            <Input
              placeholder="Webhook Verify Key"
              value={webhookKey}
              onChange={(e) => setWebhookKey(e.target.value)}
            />
            <Input
              placeholder="Company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
            <Input
              placeholder="Country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
            <Input
              placeholder="App Secret"
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
            />

            <div className="grid gap-2">
              <label className="text-sm font-medium">Assigned Users</label>
              <div className="border rounded-md p-3 max-h-[150px] overflow-y-auto space-y-2">
                {users.map((u) => (
                  <div key={u.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`user-${u.id}`}
                      checked={selectedUserIds.includes(u.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedUserIds([...selectedUserIds, u.id]);
                        } else {
                          setSelectedUserIds(
                            selectedUserIds.filter((id) => id !== u.id),
                          );
                        }
                      }}
                    />
                    <label
                      htmlFor={`user-${u.id}`}
                      className="text-sm cursor-pointer select-none"
                    >
                      {u.fullName}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleSubmit}>
              {mode === "edit" ? "Update" : "Add"} Tenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {editingTenant && (
        <EditTenantModal
          tenant={editingTenant}
          isOpen={!!editingTenant}
          onClose={() => setEditingTenant(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </>
  );
}
