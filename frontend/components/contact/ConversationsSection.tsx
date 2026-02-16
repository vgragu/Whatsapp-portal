import Table from "./Table";

export default function ConversationsSection({
  conversations,
}: {
  conversations: any[];
}) {
  const headers = [
    "Topic",
    "Created Date",
    "Channel",
    "Status",
    "Handled By",
    "Resolved On",
    "Last Updated On",
  ];
  const data = conversations.map((c) => [
    c.topic,
    c.createdDate,
    c.channel,
    c.status,
    c.handledBy,
    c.resolvedOn,
    c.lastUpdatedOn,
  ]);

  return (
    <div className="mt-6 bg-gray-800 p-6 rounded-lg">
      <Table headers={headers} data={data} />
    </div>
  );
}
