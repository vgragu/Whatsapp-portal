"use client";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Bot, Check, Plus, X, LoaderIcon, PanelLeftClose } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BackButton } from "@/components/ui/backbutton";
import { useSidebar } from "@/components/ui/sidebar";
import { useTenantStore } from "@/app/store/tenantStore";
import { useSelectedBotStore } from "@/app/store/useSelectedBotStore";
import { toast } from "sonner";

interface Bot {
  id: string;
  name: string;
  status: boolean;
  tenant: {
    businessId: string;
  };
  createdAt: string;
  updatedAt: string;
}

export default function BotsPage() {
  const { selectedTenant } = useTenantStore();
  const { setSelectedBot } = useSelectedBotStore();
  const [bots, setBots] = useState<Bot[]>([]);
  const [open, setOpen] = useState(false);
  const [newBot, setNewBot] = useState({
    name: "",
    status: false,
    tenantId: selectedTenant?.id,
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toggleSidebar } = useSidebar();

  useEffect(() => {
    async function fetchBots() {
      if (!selectedTenant) return;
      setLoading(true);
      try {
        const { data } = await api.get<Bot[]>(
          `/bots?tenantId=${selectedTenant.id}`
        );
        setBots(data);
      } catch (err: any) {
        if (err?.response?.status == 401) {
          toast.error("You don't have access.");
        }
        toast.error("Failed to load bots.");
      } finally {
        setLoading(false);
      }
    }

    fetchBots();
  }, [selectedTenant]);

  const handleCreateBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBot.name.trim() || !selectedTenant) return;

    setSaving(true);
    try {
      const payload = {
        ...newBot,
        tenantId: selectedTenant.id,
      };
      const { data } = await api.post("/bots", payload);
      setBots((prev) => [data, ...prev]);
      setNewBot({ name: "", status: false, tenantId: selectedTenant.id });
      setOpen(false);
      toast.success(`Bot ${newBot.name} created successfully.`);
    } catch (err) {
      toast.error("Error creating bot.Try again Later.");
    } finally {
      setSaving(false);
    }
  };

  const canCreateBot = bots.length === 0;

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-border p-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div>
              <BackButton />
              <button
                type="button"
                onClick={toggleSidebar}
                className="inline-flex items-center justify-center rounded-md p-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
            </div>
            <Separator orientation="vertical" className="mx-2 h-4" />
            <h1 className="text-lg font-semibold">My Bots</h1>
          </div>

          <Dialog
            open={open}
            onOpenChange={(val) => {
              if (!canCreateBot) return;
              setOpen(val);
              if (!val) {
                setNewBot({
                  name: "",
                  status: false,
                  tenantId: selectedTenant?.id,
                });
              }
            }}
          >
            {canCreateBot && (
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" disabled={saving}>
                  {saving ? (
                    <LoaderIcon className="animate-spin w-4 h-4 mr-2" />
                  ) : (
                    <Plus className="w-4 h-4 mr-2" />
                  )}
                  Add Bot
                </Button>
              </DialogTrigger>
            )}
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add New Bot</DialogTitle>
                <DialogDescription>
                  Fill in the bot details below.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateBot} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="botName">Bot Name</Label>
                  <Input
                    id="botName"
                    placeholder="Enter bot name"
                    value={newBot.name}
                    onChange={(e) =>
                      setNewBot({ ...newBot, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="botStatus">Active</Label>
                  <Switch
                    id="botStatus"
                    checked={newBot.status}
                    onCheckedChange={(checked) =>
                      setNewBot({ ...newBot, status: checked })
                    }
                  />
                </div>

                <div className="flex justify-end space-x-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && (
                      <LoaderIcon className="animate-spin w-4 h-4 mr-2" />
                    )}
                    Save Bot
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-400">
            <LoaderIcon className="animate-spin inline-block w-6 h-6 mr-2" />
            Loading bots...
          </div>
        ) : bots.length > 0 ? (
          bots.map((bot) => (
            <Link href={`/bots/${bot.id}`} key={bot.id}>
              <Card
                className="flex flex-col items-center p-4 space-y-2 gap-4 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setSelectedBot(bot)}
              >
                <div className="w-30 h-30 p-3 rounded-full bg-gray-100 flex items-center justify-center">
                  <Bot className="w-20 h-20 text-green-950" />
                </div>
                <h3 className="text-base font-semibold">{bot.name}</h3>
                <div className="flex items-center space-x-2">
                  {bot.status ? (
                    <Check className="stroke-green-500" size={20} />
                  ) : (
                    <X className="stroke-red-500" size={20} />
                  )}
                </div>
              </Card>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center text-gray-500">
            No bots found for this business.
          </div>
        )}
      </div>
    </div>
  );
}
