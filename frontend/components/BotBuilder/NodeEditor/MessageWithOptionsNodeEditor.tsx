interface Props {
  data: any;
  onChange: (field: string, value: any) => void;
}

export default function OptionsNodeEditor({ data, onChange }: Props) {
  const options = data.options || [];

  const addOption = () => {
    const newOption = {
      id: `opt-${Date.now()}`,
      text: "New Option",
      value: `option_${options.length + 1}`
    };
    onChange("options", [...options, newOption]);
  };

  const updateOption = (index: number, field: string, value: string) => {
    const updatedOptions = [...options];
    updatedOptions[index] = { ...updatedOptions[index], [field]: value };
    onChange("options", updatedOptions);
  };

  const removeOption = (index: number) => {
    onChange("options", options.filter((_: any, i: number) => i !== index));
  };

  return (
    <div>
      <label className="block text-sm mb-1">Question Text</label>
      <textarea
        value={data.text || ""}
        onChange={(e) => onChange("text", e.target.value)}
        className="w-full h-20 border p-2 rounded mb-3"
        placeholder="What can I help you with?"
      />

      <label className="block text-sm mb-2">Options</label>
      <div className="space-y-2">
        {options.map((opt: any, index: number) => (
          <div key={opt.id || index} className="border rounded p-2">
            <input
              type="text"
              value={opt.text || ""}
              onChange={(e) => updateOption(index, "text", e.target.value)}
              placeholder="Option text"
              className="w-full border rounded px-2 py-1 mb-1"
            />
            <input
              type="text"
              value={opt.value || ""}
              onChange={(e) => updateOption(index, "value", e.target.value)}
              placeholder="Option value"
              className="w-full border rounded px-2 py-1 mb-1"
            />
            <button
              onClick={() => removeOption(index)}
              className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={addOption}
        className="mt-2 px-3 py-1 bg-blue-500 text-white rounded text-sm"
      >
        + Add Option
      </button>
    </div>
  );
}