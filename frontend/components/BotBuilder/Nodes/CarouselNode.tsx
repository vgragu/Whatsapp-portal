import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Handle, Position, NodeProps } from "reactflow";

export default function CarouselNode({ data }: NodeProps) {
  return (
    <Card className="rounded-lg border p-3 shadow-md w-40">
      <CardTitle className="font-semibold text-sm">Carousel</CardTitle>
      <CardContent className="text-xs px-0">
        {data.items?.length || 0} items
      </CardContent>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </Card>
  );
}
