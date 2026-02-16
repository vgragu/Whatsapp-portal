import SetPasswordForm from "@/components/set-password-form";

interface SetPasswordPageProps {
  searchParams: {
    email?: string;
  };
}

export default async function SetPasswordPage({
  searchParams,
}: SetPasswordPageProps) {
  const email = (await searchParams.email) || "";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="bg-white rounded-lg shadow-lg p-10 max-w-md w-full">
        <h2 className="text-2xl font-bold mb-4">Set Your New Password</h2>
        <p className="mb-6">
          for email: <strong>{email}</strong>
        </p>
        <SetPasswordForm email={email} />
      </div>
    </div>
  );
}
