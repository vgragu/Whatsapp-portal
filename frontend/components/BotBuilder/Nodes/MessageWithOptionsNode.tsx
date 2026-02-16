import { Card, CardTitle } from "@/components/ui/card";
import { Handle, Position, NodeProps } from "reactflow";

export default function MessageWithOptionsNode({ data }: NodeProps) {
  return (
    <Card className="rounded-lg border p-3 shadow-md gap-2">
      <CardTitle className="font-semibold text-sm">
        Message with Options
      </CardTitle>
      <div className="text-xs">{data.text || "Choose an option"}</div>

      {data.options && Array.isArray(data.options) && (
        <>
          <ul className="ml-6 list-disc [&>li]:mt-2 text-xs">
            {data.options.map((opt: any, i: number) => (
              <li key={i}>
                {typeof opt === "string" ? opt : opt.text}
                <Handle
                  type="source"
                  position={Position.Right}
                  id={opt.id || opt.value || `option-${i}`}
                  style={{
                    top: `${60 + i * 25}px`,
                    background: "#3b82f6",
                    width: "8px",
                    height: "8px",
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <Handle type="target" position={Position.Top} />
    </Card>
  );
}
