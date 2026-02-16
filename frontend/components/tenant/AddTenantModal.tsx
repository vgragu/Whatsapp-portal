"use client";

import * as React from "react";
import { Plus } from "lucide-react";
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

type User = {
  id: string;
  name: string;
};

export function AddTenantModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [tenantName, setTenantName] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [displayNumber, setDisplayNumber] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [webhookKey, setWebhookKey] = useState("");
  const [company, setCompany] = useState("");
  const [country, setCountry] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const [users, setUsers] = useState<User[]>([]);
  useEffect(() => {
    fetch("/api/users")
      .then((res) => res.json())
      .then((data) => setUsers(data));
  }, []);

  const handleSubmit = () => {
    const payload = {
      name: tenantName,
      businessId,
      phoneNumberId,
      displayNumber,
      accessToken,
      webhookVerifyKey: webhookKey,
      company,
      country,
      appSecret: appSecret || undefined,
      users: selectedUserIds,
    };
    console.log("Create Tenant Payload:", payload);
    // Call your API to create tenant here
    setIsOpen(false);
  };

  return (
    <>
      {/* Trigger for modal */}
      <div
        className="flex size-6 items-center justify-center rounded-md border bg-transparent cursor-pointer"
        onClick={() => setIsOpen(true)}
      >
        <Plus className="size-4" />
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Tenant</DialogTitle>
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
              placeholder="App Secret"
              value={appSecret}
              onChange={(e) => setAppSecret(e.target.value)}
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
                        id={`user-${user.id}`}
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
                        htmlFor={`user-${user.id}`}
                        className="text-sm cursor-pointer select-none"
                      >
                        {user.name}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button onClick={handleSubmit}>Add Tenant</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
