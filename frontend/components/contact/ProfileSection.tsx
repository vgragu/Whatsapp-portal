import Table from "./Table";

export default function ProfileSection({ user }: { user: any }) {
  const attributes = user.customAttributes.map((a: any) => [a.key, a.value]);

  return (
    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-gray-800 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">User Info</h2>
        <p>
          <strong>Last Active On:</strong> {user.lastActiveOn}
        </p>
        <p>
          <strong>Joined On:</strong> {user.joinedOn}
        </p>
        <p>
          <strong>Channel:</strong> {user.channel}
        </p>
      </div>

      <div className="bg-gray-800 p-6 rounded-lg overflow-x-auto">
        <h2 className="text-xl font-semibold mb-4">Custom Attributes</h2>
        <Table headers={["Attributes", "Values"]} data={attributes} />
      </div>
    </div>
  );
}
