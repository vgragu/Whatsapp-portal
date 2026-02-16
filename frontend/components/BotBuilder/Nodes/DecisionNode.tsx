import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Handle, Position } from "reactflow";

export default function DecisionNode({ data }: any) {
  return (
    <Card className="rounded-lg border p-3 shadow-md w-40">
      <CardTitle className="font-semibold">Decision</CardTitle>
      <CardContent className="text-x">{data?.label || "True / False?"}</CardContent>
      <Handle
        type="source"
        position={Position.Bottom}
        id="true"
        style={{ left: "30%", background: "green" }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="false"
        style={{ left: "70%", background: "red" }}
      />
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: "#555" }}
      />
    </Card>
  );
}
