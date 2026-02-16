import { Handle, Position, NodeProps } from "reactflow";
import { Card, CardContent, CardTitle } from "@/components/ui/card";

type MessageNodeProps = NodeProps & {
  onDelete?: (id: string) => void;
};

export default function MessageNode({ id, data, onDelete }: MessageNodeProps) {
  return (
    <Card className="relative rounded-lg border p-3 shadow-md">
      <CardTitle className="font-semibold text-sm">Message</CardTitle>
      <CardContent className="text-xs px-0 max-w-50">{data.text || "New message"}</CardContent>

      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </Card>
  );
}
