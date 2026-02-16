import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Handle, Position, NodeProps } from "reactflow";

export default function TemplateNode({ data }: NodeProps) {
  return (
    <Card className="relative rounded-lg border p-3 shadow-md w-48">
      <CardTitle className="font-semibold text-sm">Template Message</CardTitle>

      <CardContent className="text-xs px-0 mt-1">
        {data.templateData.name ? (
          <p className="font-medium text-primary text-sm">
            {data.templateData.name}
          </p>
        ) : (
          <p className="text-muted-foreground">No Template Selected</p>
        )}
      </CardContent>

      <Handle type="target" position={Position.Top} className="w-3 h-3" />
      <Handle type="source" position={Position.Bottom} className="w-3 h-3" />
    </Card>
  );
}
