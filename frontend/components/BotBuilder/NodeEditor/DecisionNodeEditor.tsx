interface DecisionNodeEditorProps {
  data: any;
  onChange: (field: string, value: any) => void;
}

export default function DecisionNodeEditor({ data, onChange }: DecisionNodeEditorProps) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">Condition</label>
      <input
        type="text"
        value={data.condition || ""}
        onChange={(e) => onChange("condition", e.target.value)}
        placeholder="e.g. userInput === 'yes'"
        className="w-full border rounded p-2"
      />
      <p className="text-xs mt-1">
        This expression will decide the True / False path.
      </p>
    </div>
  );
}
