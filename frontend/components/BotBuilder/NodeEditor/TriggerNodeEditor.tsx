"use client";

import api from "@/lib/api";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Node } from "reactflow";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectValue,
  SelectItem,
} from "@/components/ui/select";

interface Flow {
  id: string;
  flowName: string;
  status: boolean;
}

interface Props {
  data: any;
  onChange: (field: string, value: any) => void;
  otherNodes: Node[];
}

export default function TriggerNodeEditor({ data, onChange, otherNodes }: Props) {
  const [flows, setFlows] = useState<Flow[]>([]);
  const [loading, setLoading] = useState(false);
  const { id } = useParams();
  console.log(data);
  useEffect(() => {
    async function fetchFlows() {
      try {
        setLoading(true);
        const res = await api.get(`/bot-flows/${id}`);
        const allFlows = res.data.flows || [];

        const usedFlowIds = otherNodes
          .filter((n) => n.type === "trigger" && n.data?.flowData?.flowId)
          .map((n) => n.data.flowData.flowId);

        const filtered = allFlows.filter(
          (f: Flow) =>
            f.id !== data.currentFlowId &&
            f.status == true &&
            !usedFlowIds.includes(f.id)
        );
        setFlows(filtered);
      } catch (err) {
        console.error("Failed to fetch flows", err);
      } finally {
        setLoading(false);
      }
    }

    fetchFlows();
  }, [id, data.currentFlowId, otherNodes]);

  const handleChange = (value: string) => {
    const selected = flows.find((f) => f.id === value);
    onChange("flowData", {
      flowId: value,
      flowName: selected?.flowName || "",
    });
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Select Flow to Trigger</label>
      <Select
        value={data.flowData.flowId || ""}
        onValueChange={(value) => {
          handleChange(value);
        }}
        disabled={loading}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select a flow" />
        </SelectTrigger>

        <SelectContent>
          {flows.length === 0 && !loading && (
            <div className="text-center text-sm text-muted-foreground py-2">
              No flows found
            </div>
          )}

          {flows.map((flow) => (
            <SelectItem key={flow.id} value={flow.id}>
              {flow.flowName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {loading && (
        <p className="text-xs text-muted-foreground">Loading flows...</p>
      )}
    </div>
  );
}
