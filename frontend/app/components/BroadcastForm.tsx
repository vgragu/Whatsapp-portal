"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBroadcast } from "../api/broadcastApi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const BroadcastForm: React.FC = () => {
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    sender: "918888888888",
    messageType: "free-text",
    messageText: "",
    mediaUrl: "",
    caption: "",
    createdBy: "admin123",
    audienceType: "manual-selection",
    scheduleType: "none",
    interval: 300000,
    cron: "",
    contacts: [{ id: "1", phone: "91" }],
  });

  const mutation = useMutation({
    mutationFn: createBroadcast,
    onSuccess: () => {
      toast.success("✅ Broadcast created!");
      queryClient.invalidateQueries(["pendingJobs", "stats"]);
      setForm({
        ...form,
        messageText: "",
        mediaUrl: "",
        caption: "",
        contacts: [{ id: "1", phone: "" }],
        interval: 300000,
        cron: "",
      });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create broadcast ❌");
    },
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSelectChange = (name: string, value: string) => {
    setForm({ ...form, [name]: value });
  };

  const handlePhoneChange = (index: number, value: string) => {
    const contacts = [...form.contacts];
    contacts[index].phone = value;
    setForm({ ...form, contacts });
  };

  const addContact = () => {
    setForm({
      ...form,
      contacts: [...form.contacts, { id: String(form.contacts.length + 1), phone: "" }],
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  return (
    <Card className="w-full max-w-2xl mx-auto my-6 shadow-lg rounded-2xl">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">📤 Create Broadcast</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Message Type */}
          <div>
            <Label>Message Type</Label>
            <Select
              value={form.messageType}
              onValueChange={(val) => handleSelectChange("messageType", val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select message type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="free-text">Free Text</SelectItem>
                <SelectItem value="image">Image</SelectItem>
                <SelectItem value="document">Document</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Message Text */}
          <div>
            <Label htmlFor="messageText">Message Text</Label>
            <Input
              id="messageText"
              name="messageText"
              placeholder="Enter your message"
              value={form.messageText}
              onChange={handleChange}
              required={form.messageType === "free-text"}
            />
          </div>

          {/* Media URL */}
          <div>
            <Label htmlFor="mediaUrl">Media URL</Label>
            <Input
              id="mediaUrl"
              name="mediaUrl"
              placeholder="https://example.com/file.jpg"
              value={form.mediaUrl}
              onChange={handleChange}
              required={form.messageType !== "free-text"}
            />
          </div>

          {/* Caption */}
          <div>
            <Label htmlFor="caption">Caption</Label>
            <Input
              id="caption"
              name="caption"
              placeholder="Enter caption"
              value={form.caption}
              onChange={handleChange}
            />
          </div>

          {/* Schedule Type */}
          <div>
            <Label>Schedule Type</Label>
            <Select
              value={form.scheduleType}
              onValueChange={(val) => handleSelectChange("scheduleType", val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select schedule type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Immediate</SelectItem>
                <SelectItem value="interval">Interval</SelectItem>
                <SelectItem value="cron">Cron</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Interval / Cron Inputs */}
          {form.scheduleType === "interval" && (
            <div>
              <Label htmlFor="interval">Interval (ms)</Label>
              <Input
                id="interval"
                type="number"
                name="interval"
                value={form.interval}
                onChange={handleChange}
              />
            </div>
          )}
          {form.scheduleType === "cron" && (
            <div>
              <Label htmlFor="cron">Cron Expression</Label>
              <Input
                id="cron"
                name="cron"
                placeholder="0 9 * * *"
                value={form.cron}
                onChange={handleChange}
              />
            </div>
          )}

          {/* Contacts */}
          <div>
            <Label>Contacts</Label>
            <div className="space-y-2">
              {form.contacts.map((c, i) => (
                <Input
                  key={c.id}
                  type="tel"
                  placeholder="Phone number"
                  value={c.phone}
                  onChange={(e) => handlePhoneChange(i, e.target.value)}
                  required
                />
              ))}
            </div>
            <Button type="button" onClick={addContact} variant="secondary" className="mt-2">
              ➕ Add Contact
            </Button>
          </div>

          {/* Submit */}
          <Button type="submit" disabled={mutation.isLoading} className="w-full">
            {mutation.isLoading ? "Sending..." : "Send Broadcast"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
