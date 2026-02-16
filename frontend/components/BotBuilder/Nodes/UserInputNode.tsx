import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Handle, Position } from "reactflow";

interface UserInputNodeProps {
  data: {
    label?: string;
    fieldName?: string;
    fieldType?: string;
  };
}

export default function UserInputNode({ data }: UserInputNodeProps) {
  return (
    <Card className="relative rounded-lg border p-3 shadow-md">
      <CardTitle className="font-medium">{data.label || "User Input"}</CardTitle>
      <CardContent className="text-xs px-0">
        {data.fieldName || "Field"}
      </CardContent>
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-blue-500" />
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-green-500" />
    </Card>
  );
}
