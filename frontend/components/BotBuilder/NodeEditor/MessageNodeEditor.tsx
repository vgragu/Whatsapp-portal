import { useState, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";

interface MessageNodeEditorProps {
  data: any;
  onChange: (field: string, value: any) => void;
}

export default function MessageNodeEditor({ data, onChange }: MessageNodeEditorProps) {
  const [text, setText] = useState(data?.text || "");

  useEffect(() => {
    setText(data?.text || "");
  }, [data?.text]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setText(newValue);
    onChange("text", newValue);
  };

  return (
    <div>
      <label className="block text-sm font-medium mb-1">Message</label>
      <Textarea
        value={text}
        onChange={(e) => handleInputChange(e as any)}
        className="w-full border rounded px-2 py-1"
        placeholder="Enter your message..."
      />
    </div>
  );
}
