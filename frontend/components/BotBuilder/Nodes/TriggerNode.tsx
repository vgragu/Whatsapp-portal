import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Handle, Position, NodeProps } from "reactflow";

export default function TriggerNode({ data }: NodeProps) {
  return (
    <Card className="relative rounded-lg border p-3 shadow-md w-48">
      <CardTitle className="font-semibold text-sm">Trigger Flow</CardTitle>

      <CardContent className="text-xs px-0 mt-1">
        {data.flowData.flowName ? (
          <p className="font-medium text-primary text-sm">
            {data.flowData.flowName}
          </p>
        ) : (
          <p className="text-muted-foreground">No flow selected</p>
        )}
      </CardContent>

      <Handle type="target" position={Position.Top} className="w-3 h-3" />
      <Handle type="source" position={Position.Bottom} className="w-3 h-3" />
    </Card>
  );
}
