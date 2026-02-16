import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface UserInputNodeEditorProps {
  data: any;
  onChange: (field: string, value: any) => void;
}

export default function UserInputNodeEditor({
  data,
  onChange,
}: UserInputNodeEditorProps) {
  const handleInputChange = (field: string, value: any) => {
    onChange(field, value);
  };

  return (
    <div>
      <label className="block text-sm my-2">Label</label>
      <Textarea
        value={data.label || ""}
        onChange={(e) => handleInputChange("label", e.target.value)}
        className="border rounded w-full p-1 mb-2"
        placeholder="e.g., Ask for Name"
      />



      <label className="block text-sm my-2">Field Name</label>
      <input
        type="text"
        value={data.fieldName || ""}
        onChange={(e) => handleInputChange("fieldName", e.target.value)}
        className="border rounded w-full p-1 mb-2"
        placeholder="e.g., name, email, phone"
      />

    </div>
  );
}
