"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface AddFlowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (flowData: {
    flowName: string;
    status: boolean;
  }) => void;
  isLoading?: boolean;
}

export default function AddFlowDialog({
  open,
  onOpenChange,
  onSubmit,
  isLoading = false,
}: AddFlowDialogProps) {
  const [flowName, setFlowName] = useState("");
  const [status, setStatus] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!flowName.trim()) {
      return;
    }

    onSubmit({
      flowName: flowName.trim(),
      status,
    });

    setFlowName("");
    setStatus(true);
  };

  const handleClose = () => {
    if (!isLoading) {
      onOpenChange(false);
      setFlowName("");
      setStatus(true);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create New Flow</DialogTitle>
            <DialogDescription>
              Add a new conversation flow to your bot. Give it a descriptive name.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="flowName">
                Flow Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="flowName"
                placeholder="e.g., Welcome Flow, Support Flow"
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
                disabled={isLoading}
                required
                maxLength={30}
              />
              <p className="text-xs text-muted-foreground">
                {flowName.length}/30 characters
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="status">Active Status</Label>
                <p className="text-xs text-muted-foreground">
                  Enable this flow immediately after creation
                </p>
              </div>
              <Switch
                id="status"
                checked={status}
                onCheckedChange={setStatus}
                disabled={isLoading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !flowName.trim()}>
              {isLoading ? "Creating..." : "Create Flow"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}