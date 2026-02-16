"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTenantStore } from "@/app/store/tenantStore";
import api from "@/lib/api";
import { getBotName } from "@/lib/getBotName";

interface Bot {
  id: string;
  flowName: string;
  botName?: string;
}

interface BotTrigger {
  id: string;
  botFlowId: string;
  keyword: string;
  type: string;
  message: string;
  isActive: boolean;
  bot?: Bot;
}

interface TriggerFormProps {
  bots: Bot[];
  initialData?: Partial<BotTrigger>;
  onSubmit: (data: Partial<BotTrigger>) => void;
}

const TriggerForm: React.FC<TriggerFormProps> = ({
  bots,
  initialData,
  onSubmit,
}) => {
  console.log(bots, "within  tigger");
  const [botFlowId, setBotFlowId] = useState(initialData?.botFlowId || "");
  const [keyword, setKeyword] = useState(initialData?.keyword || "");
  const [type, setType] = useState(initialData?.type || "trigger");
  const [message, setMessage] = useState(initialData?.message || "");

  useEffect(() => {
    setBotFlowId(initialData?.botFlowId || "");
    setKeyword(initialData?.keyword || "");
    setType(initialData?.type || "trigger");
    setMessage(initialData?.message || "");
  }, [initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ botFlowId, keyword, type, message });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Bot selection */}
      <Select value={botFlowId} onValueChange={setBotFlowId} required>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select Bot" />
        </SelectTrigger>
        <SelectContent className="w-full">
          {bots &&
            bots.map((bot) => (
              <SelectItem key={bot.id} value={bot.id} className="w-full">
                {bot.botName
                  ? `${bot.botName} - ${bot.flowName}`
                  : bot.flowName}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>

      {/* Keyword */}
      <Input
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="Keyword"
        required
      />

      {/* Type */}
      <Select value={type} onValueChange={setType}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select Type" />
        </SelectTrigger>
        <SelectContent className="w-full">
          <SelectItem value="trigger">Trigger</SelectItem>
          <SelectItem value="auto_reply">Auto Reply</SelectItem>
        </SelectContent>
      </Select>

      {/* Message */}
      <Input
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Message"
        required
      />

      <DialogFooter>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  );
};

export default function TriggersPage() {
  const [businessId, setBusinessId] = useState("");
  const { selectedTenant } = useTenantStore();
  const [triggers, setTriggers] = useState<BotTrigger[]>([]);
  const [bots, setBots] = useState<Bot[]>([]);
  const [editTrigger, setEditTrigger] = useState<BotTrigger | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setBusinessId(selectedTenant?.id || "");
  }, [selectedTenant]);

  const fetchTriggers = async () => {
    if (!businessId) return;
    try {
      const { data } = await api.get(`/bot-trigger/${businessId}`);
      setTriggers(data);
    } catch (error) {
      console.error("Failed to fetch triggers:", error);
    }
  };

  const fetchBots = async () => {
    if (!businessId) return;
    try {
      const res = await api.get(`/bots?tenantId=${businessId}`);
      const dataBody = res.data;

      // Handle both direct arrays and wrapped responses
      const botList = Array.isArray(dataBody) ? dataBody : dataBody?.data || [];

      if (Array.isArray(botList)) {
        const allFlows = botList.flatMap((bot: any) => {
          const flows = bot.flows || [];
          return flows.map((flow: any) => ({
            ...flow,
            botName: bot.name,
          }));
        });
        setBots(allFlows);
      }
    } catch (error) {
      console.error("fetchBots: Error:", error);
      setBots([]);
    }
  };

  useEffect(() => {
    fetchTriggers();
    fetchBots();
  }, [businessId]);

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/bot-trigger/${id}`);
      fetchTriggers();
    } catch (error) {
      console.error("Failed to delete trigger:", error);
    }
  };

  const handleSubmit = async (data: Partial<BotTrigger>) => {
    try {
      if (editTrigger) {
        await api.patch(`/bot-trigger/edit-trigger/${editTrigger.id}`, data);
      } else {
        await api.post(`/bot-trigger`, {
          ...data,
          businessId,
        });
      }
      setOpen(false);
      setEditTrigger(null);
      fetchTriggers();
    } catch (error) {
      console.error("Failed to save trigger:", error);
    }
  };

  return (
    <div className="p-6">
      {bots && (
        <Dialog
          open={open}
          onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) setEditTrigger(null);
          }}
        >
          <DialogTrigger asChild>
            <Button className="mb-4" onClick={() => setEditTrigger(null)}>
              Add Trigger
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editTrigger ? "Edit Trigger" : "Add Trigger"}
              </DialogTitle>
            </DialogHeader>
            <TriggerForm
              bots={bots}
              initialData={editTrigger ?? undefined}
              onSubmit={handleSubmit}
            />
          </DialogContent>
        </Dialog>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Keyword</TableHead>
            <TableHead>Bot Flow</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Message</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {triggers &&
            triggers.map((t) => (
              <TableRow key={t.id}>
                <TableCell>{t.keyword}</TableCell>
                <TableCell>
                  {bots &&
                    getBotName(
                      t.botFlowId,
                      bots.map((b) => ({ id: b.id, name: b.flowName })),
                    )}
                </TableCell>
                <TableCell className="capitalize">{t.type}</TableCell>
                <TableCell>{t.message}</TableCell>
                <TableCell className="space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditTrigger(t);
                      setOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(t.id)}
                  >
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}
