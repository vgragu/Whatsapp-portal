"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useState } from "react";
import axios from "axios";

type User = {
  id: string;
  fullName: string;
};

type Tenant = {
  id: string;
  name: string;
  businessId: string;
  phoneNumberId: string;
  displayNumber: string;
  accessToken: string; // Likely encrypted or handled securely, but we might overwrite it
  webhookVerifyKey: string;
  company?: string;
  country?: string;
  users?: User[]; // Depending on how it's returned
};

interface EditTenantModalProps {
  tenant: Tenant;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditTenantModal({
  tenant,
  isOpen,
  onClose,
  onSuccess,
}: EditTenantModalProps) {
  const [tenantName, setTenantName] = useState(tenant?.name || "");
  const [businessId, setBusinessId] = useState(tenant?.businessId || "");
  const [phoneNumberId, setPhoneNumberId] = useState(
    tenant?.phoneNumberId || ""
  );
  const [displayNumber, setDisplayNumber] = useState(
    tenant?.displayNumber || ""
  );
  const [accessToken, setAccessToken] = useState(""); // Don't pre-fill sensitive token usually, or handle carefully
  const [webhookKey, setWebhookKey] = useState(""); // Same for key
  const [company, setCompany] = useState(tenant?.company || "");
  const [country, setCountry] = useState(tenant?.country || "");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>(
    tenant?.users?.map((u) => u.id) || []
  );

  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    if (tenant && isOpen) {
      // Fetch fresh tenant data (with decrypted tokens)
      const fetchTenantDetails = async () => {
        try {
          const res = await axios.get(
            `${process.env.NEXT_PUBLIC_API_URL}/tenants/${tenant.id}`
          );
          const fullTenant = res.data;

          setTenantName(fullTenant.name);
          setBusinessId(fullTenant.businessId);
          setPhoneNumberId(fullTenant.phoneNumberId);
          setDisplayNumber(fullTenant.displayNumber);
          // Access token and key should now be decrypted from the backend
          setAccessToken(fullTenant.accessToken || "");
          setWebhookKey(fullTenant.webhookVerifyKey || "");
          setCompany(fullTenant.company || "");
          setCountry(fullTenant.country || "");
          setSelectedUserIds(fullTenant.users?.map((u: User) => u.id) || []);
        } catch (error) {
          console.error("Failed to fetch tenant details:", error);
          // Fallback to prop data if fetch fails
          setTenantName(tenant.name);
          setBusinessId(tenant.businessId);
          setPhoneNumberId(tenant.phoneNumberId);
          setDisplayNumber(tenant.displayNumber);
          setCompany(tenant.company || "");
          setCountry(tenant.country || "");
          setSelectedUserIds(tenant.users?.map((u) => u.id) || []);
        }
      };
      fetchTenantDetails();
    }
  }, [tenant, isOpen]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(
          `${process.env.NEXT_PUBLIC_API_URL}/users/allusers`
        );
        setUsers(res.data);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      }
    };
    fetchUsers();
  }, []);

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

    // Only send these if they are provided (user wants to update them)
    if (accessToken) payload.accessToken = accessToken;
    if (webhookKey) payload.webhookVerifyKey = webhookKey;

    try {
      const res = await axios.patch(
        `${process.env.NEXT_PUBLIC_API_URL}/tenants/${tenant.id}`,
        payload
      );
      alert("Tenant updated successfully");
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error("Error updating tenant:", error);
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to update tenant";
      alert(message);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Tenant</DialogTitle>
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
            placeholder="Access Token (Leave blank to keep current)"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
          />
          <Input
            placeholder="Webhook Verify Key (Leave blank to keep current)"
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

          {/* Multi-select Users */}
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Assign Users
            </label>
            <div className="h-[150px] w-full border border-slate-200 rounded-md p-4 overflow-y-auto">
              <div className="space-y-2">
                {users.map((user) => (
                  <div key={user.id} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`edit-user-${user.id}`}
                      checked={selectedUserIds.includes(user.id)}
                      onChange={() => {
                        setSelectedUserIds((prev) =>
                          prev.includes(user.id)
                            ? prev.filter((id) => id !== user.id)
                            : [...prev, user.id]
                        );
                      }}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <label
                      htmlFor={`edit-user-${user.id}`}
                      className="text-sm cursor-pointer select-none"
                    >
                      {user.fullName}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>Update Tenant</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
