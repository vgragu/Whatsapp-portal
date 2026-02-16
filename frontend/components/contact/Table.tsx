export default function Table({
  headers,
  data,
}: {
  headers: string[];
  data: any[][];
}) {
  return (
    <table className="w-full text-sm text-gray-300 border border-gray-700 mt-4">
      <thead className="bg-gray-800 text-gray-200">
        <tr>
          {headers.map((header) => (
            <th
              key={header}
              className="px-4 py-2 text-left border-b border-gray-700"
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row, idx) => (
          <tr key={idx} className="hover:bg-gray-800">
            {row.map((cell, i) => (
              <td key={i} className="px-4 py-2 border-b border-gray-700">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
