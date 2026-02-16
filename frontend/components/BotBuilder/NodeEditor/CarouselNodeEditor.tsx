interface Props {
  data: any;
  onChange: (field: string, value: any) => void;
}

export default function CarouselNodeEditor({ data, onChange }: Props) {
  const items = data.items || [];

  const addItem = () => {
    onChange("items", [...items, { title: "New Item" }]);
  };

  return (
    <div>
      <ul className="mb-2">
        {items.map((item: any, i: number) => (
          <li key={i} className="border p-2 mb-1 rounded bg-gray-50">
            {item.title}
          </li>
        ))}
      </ul>
      <button
        onClick={addItem}
        className="px-3 py-1 bg-blue-500 text-white rounded"
      >
        + Add Carousel Item
      </button>
    </div>
  );
}
