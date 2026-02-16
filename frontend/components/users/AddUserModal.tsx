"use client";

import { useState } from "react";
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

interface AddUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function AddUserModal({
  open,
  onOpenChange,
  onSuccess,
}: AddUserModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    role: "AGENT",
    company: [] as string[],
    country: "",
    states: [] as string[],
  });

  const handleCompanyToggle = (company: string) => {
    setFormData((prev) => ({
      ...prev,
      company: prev.company.includes(company)
        ? prev.company.filter((c) => c !== company)
        : [...prev.company, company],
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

  const COMPANIES = ["Nibav", "Elite"];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Assuming tenantId is required by backend DTO, we should fetch it from store if needed
      // For now, let's assume we handle tenantId on the backend or it's optional if managed by auth
      await api.post("/users", formData);
      onSuccess();
      onOpenChange(false);
      setFormData({
        email: "",
        password: "",
        fullName: "",
        role: "AGENT",
        company: [],
        country: "",
        states: [],
      });
    } catch (error) {
      console.error("Failed to add user:", error);
      alert("Failed to add user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] bg-slate-900 text-white border-slate-800">
        <DialogHeader>
          <DialogTitle>Add New User</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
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
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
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
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="******"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="bg-slate-800 border-slate-700"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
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
                        id={`company-${company}`}
                        checked={formData.company.includes(company)}
                        onCheckedChange={() => handleCompanyToggle(company)}
                        className="border-slate-600"
                      />
                      <Label
                        htmlFor={`company-${company}`}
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
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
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

          {formData.role === "PRESALES" && (
            <div className="space-y-2">
              <Label>States (Multi-select)</Label>
              <ScrollArea className="h-[150px] w-full border border-slate-700 rounded-md p-4 bg-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  {STATES.map((state) => (
                    <div key={state} className="flex items-center space-x-2">
                      <Checkbox
                        id={`state-${state}`}
                        checked={formData.states.includes(state)}
                        onCheckedChange={() => handleStateToggle(state)}
                        className="border-slate-600"
                      />
                      <Label
                        htmlFor={`state-${state}`}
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

          <DialogFooter>
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {loading ? "Adding..." : "Add User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
