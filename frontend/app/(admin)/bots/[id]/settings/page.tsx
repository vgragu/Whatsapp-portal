"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Save, Trash2, AlertTriangle } from "lucide-react";
import api from "@/lib/api";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { BackButton } from "@/components/ui/backbutton";
import { DeleteConfirmationDialog } from "@/components/BotBuilder/Modals/DeleteConfirmationDialog";
import useRedirectOnTenantChange from "@/hooks/useRedirectOnTenantChange";

interface Bot {
  id: string;
  name: string;
  status: boolean;
  businessId: string;
  description?: string;
  welcomeMessage?: string;
  language?: string;
  timezone?: string;
  createdAt: string;
  updatedAt: string;
}

const page = () => {
  const { id } = useParams();
  const [bot, setBot] = useState<Bot | null>(null);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useRedirectOnTenantChange("/bots");

  useEffect(() => {
    const fetchBot = async () => {
      try {
        const res = await api.get(`/bots/${id}`);
        setBot(res.data);
      } catch (err) {
        toast.error("Failed to fetch bot data");
      }
    };

    fetchBot();
  }, [id]);

  const handleSave = async () => {
    try {
      const payload = {
        name: bot?.name,
        businessId: bot?.businessId,
        status: bot?.status,
      };
      const response = await api.patch(`/bots/${id}`, payload);
      if (response.status === 200) {
        toast.success("Bot settings saved successfully");
      }
    } catch (err: any) {
      if (err?.response?.status == 401) {
        toast.error("You don't have access.");
      }
      const message =
        err.response?.data?.message || "Failed to save bot settings";
      toast.error(Array.isArray(message) ? message.join(", ") : message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      const response = await api.delete(`/bots/${id}`);
      if (response.status == 200) {
        router.push("/bots");
        toast.success("Bot deleted successfully");
      }
    } catch (err: any) {
      if (err?.response?.status == 401) {
        toast.error("You don't have access.");
      }
      const message = err.response?.data?.message || "Failed to delete bot";
      toast.error(Array.isArray(message) ? message.join(", ") : message);
    } finally {
      setSaving(false);
    }
  };

  if (!bot) {
    return;
  }

  return (
    <>
      <div className="flex flex-col h-full">
        <div className="border-b border-border p-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div>
                <BackButton />
                {/* <button
                  type="button"
                  onClick={toggleSidebar}
                  className={
                    "inline-flex items-center justify-center rounded-md p-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  }
                >
                  <PanelLeftClose className="h-5 w-5" />
                </button> */}
              </div>
              <Separator
                orientation="vertical"
                className="mx-2 data-[orientation=vertical]:h-4"
              />
              <h1 className="text-lg font-semibold">Bot Settings</h1>
              <p className="text-xs text-muted-foreground">
                Configure your bot's behavior and preferences
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6 max-w-4xl">
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>
                  Update your bot's basic details and status
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Bot Name</Label>
                    <Input
                      id="name"
                      value={bot.name}
                      onChange={(e) => setBot({ ...bot, name: e.target.value })}
                      placeholder="Enter bot name"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={bot.description || ""}
                    onChange={(e) =>
                      setBot({ ...bot, description: e.target.value })
                    }
                    placeholder="Describe what this bot does..."
                    rows={3}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="status"
                    checked={bot.status}
                    onCheckedChange={(checked) =>
                      setBot({ ...bot, status: checked })
                    }
                  />
                  <Label htmlFor="status">Bot Active</Label>
                  <Badge
                    variant={bot.status ? "default" : "secondary"}
                    className="ml-2"
                  >
                    {bot.status ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div className="text-right">
                  <Button size="lg" onClick={handleSave} disabled={saving}>
                    <Save className="w-5 h-5 mr-2" />
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </CardContent>
            </Card>
            <Card className="border-red-800">
              <CardHeader>
                <CardTitle className="text-red-400">
                  Danger Zone
                </CardTitle>
                <CardDescription>
                  Irreversible and destructive actions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-red-950/20 border border-red-800 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="font-medium text-red-100">
                        Delete Bot
                      </h4>
                      <p className="text-sm text-red-300 mt-1">
                        Once you delete a bot, there is no going back. This will
                        permanently delete all flows, conversations, and data.
                      </p>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="mt-3"
                        onClick={() => setOpen(true)}
                        disabled={saving}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Bot
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      <DeleteConfirmationDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete Bot"
        description={`Are you sure you want to delete "${bot.name}"? This action cannot be undone.`}
        onConfirm={handleDelete}
        loading={saving}
      />
    </>
  );
};

export default page;
