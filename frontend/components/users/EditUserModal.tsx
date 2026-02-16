"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import api from "@/lib/api";

const STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const ROLES = ["ADMIN", "MANAGER", "AGENT", "PRESALES", "SALES"];

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  company: string[];
  country: string;
  states: string[];
  isActive: boolean;
  tenantIds: string[];
}

interface EditUserModalProps {
  user: User | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function EditUserModal({
  user,
  open,
  onOpenChange,
  onSuccess,
}: EditUserModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "", // Optional for edit
    fullName: "",
    role: "AGENT",
    company: [] as string[],
    country: "",
    states: [] as string[],
    isActive: true,
    tenantIds: [] as string[],
  });

  const handleCompanyToggle = (company: string) => {
    setFormData((prev) => ({
      ...prev,
      company: prev.company.includes(company)
        ? prev.company.filter((c) => c !== company)
        : [...prev.company, company],
    }));
  };

  const COMPANIES = ["Nibav", "Elite"];

  useEffect(() => {
    if (user) {
      setFormData({
        email: user.email || "",
        password: "",
        fullName: user.fullName || "",
        role: user.role || "AGENT",
        company: user.company || "",
        country: user.country || "",
        states: user.states || [],
        isActive: user.isActive ?? true,
        tenantIds: user.tenantIds || [],
      });
    }
  }, [user]);

  const [tenants, setTenants] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (open) {
      fetchTenants();
    }
  }, [open]);

  const fetchTenants = async () => {
    try {
      const res = await api.get("/tenants");
      setTenants(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Failed to fetch tenants:", error);
    }
  };

  const handleTenantToggle = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      tenantIds: prev.tenantIds.includes(id)
        ? prev.tenantIds.filter((tid) => tid !== id)
        : [...prev.tenantIds, id],
    }));
  };

  const handleStateToggle = (state: string) => {
    setFormData((prev) => ({
      ...prev,
      states: prev.states.includes(state)
        ? prev.states.filter((s) => s !== state)
        : [...prev.states, state],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      const dataToSubmit: any = { ...formData };
      if (!dataToSubmit.password) {
        delete dataToSubmit.password;
      }

      await api.patch(`/users/${user.id}`, dataToSubmit);
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Failed to update user:", error);
      alert("Failed to update user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-slate-900 text-white border-slate-800">
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-fullName">Full Name</Label>
              <Input
                id="edit-fullName"
                placeholder="John Doe"
                value={formData.fullName}
                onChange={(e) =>
                  setFormData({ ...formData, fullName: e.target.value })
                }
                className="bg-slate-800 border-slate-700"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                placeholder="john@example.com"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="bg-slate-800 border-slate-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-password">
                Password (Leave blank to keep same)
              </Label>
              <Input
                id="edit-password"
                type="password"
                placeholder="******"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="bg-slate-800 border-slate-700"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-role">Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value) =>
                  setFormData({ ...formData, role: value })
                }
              >
                <SelectTrigger className="bg-slate-800 border-slate-700">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Company (Multi-select)</Label>
              <ScrollArea className="h-[100px] w-full border border-slate-700 rounded-md p-4 bg-slate-800">
                <div className="space-y-2">
                  {COMPANIES.map((company) => (
                    <div key={company} className="flex items-center space-x-2">
                      <Checkbox
                        id={`edit-company-${company}`}
                        checked={formData.company.includes(company)}
                        onCheckedChange={() => handleCompanyToggle(company)}
                        className="border-slate-600"
                      />
                      <Label
                        htmlFor={`edit-company-${company}`}
                        className="text-sm cursor-pointer"
                      >
                        {company}
                      </Label>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <div className="text-xs text-slate-400 mt-1">
                Selected: {formData.company.length} companies
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-country">Country</Label>
              <Input
                id="edit-country"
                placeholder="Country"
                value={formData.country}
                onChange={(e) =>
                  setFormData({ ...formData, country: e.target.value })
                }
                className="bg-slate-800 border-slate-700"
                required
              />
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="edit-isActive"
              checked={formData.isActive}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, isActive: !!checked })
              }
              className="border-slate-600"
            />
            <Label htmlFor="edit-isActive">Active Account</Label>
          </div>

          {formData.role === "PRESALES" && (
            <div className="space-y-2">
              <Label>States (Multi-select)</Label>
              <ScrollArea className="h-[150px] w-full border border-slate-700 rounded-md p-4 bg-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  {STATES.map((state) => (
                    <div key={state} className="flex items-center space-x-2">
                      <Checkbox
                        id={`edit-state-${state}`}
                        checked={formData.states.includes(state)}
                        onCheckedChange={() => handleStateToggle(state)}
                        className="border-slate-600"
                      />
                      <Label
                        htmlFor={`edit-state-${state}`}
                        className="text-sm cursor-pointer"
                      >
                        {state}
                      </Label>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <div className="text-xs text-slate-400 mt-1">
                Selected: {formData.states.length} states
              </div>
            </div>
          )}

          <div className="grid gap-2 border-t border-slate-700 pt-4 mt-2">
            <Label>Assigned Tenants</Label>
            <ScrollArea className="h-[150px] border border-slate-700 rounded-md p-3 bg-slate-800">
              <div className="space-y-2">
                {tenants.map((t) => (
                  <div key={t.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`edit-tenant-${t.id}`}
                      checked={formData.tenantIds.includes(t.id)}
                      onCheckedChange={() => handleTenantToggle(t.id)}
                      className="border-slate-600"
                    />
                    <Label
                      htmlFor={`edit-tenant-${t.id}`}
                      className="text-sm cursor-pointer select-none leading-none"
                    >
                      {t.name}
                    </Label>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="text-xs text-slate-400 mt-1">
              Selected: {formData.tenantIds.length} tenants
            </div>
          </div>

          <DialogFooter>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {loading ? "Updating..." : "Update User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
