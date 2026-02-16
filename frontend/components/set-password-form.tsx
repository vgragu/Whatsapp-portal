"use client";

import { useState } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";

export default function SetPasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!password) {
      setError("Please enter a new password.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/auth/forgot-password`,
        { email, newPassword: password }
      );
      if (res.status === 200 || res.status === 201) {
        router.push("/login");
      }
    } catch (err: unknown) {

      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || "Something went wrong.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleResetPassword} className="space-y-4">
      <input
        type="password"
        placeholder="Enter new password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className={`w-full px-4 py-2 border rounded-md focus:outline-none ${
          error ? "border-red-500" : "border-gray-300"
        }`}
      />
      {error && <p className="text-red-500 text-sm">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className={`w-full py-2 font-semibold rounded-md text-white 
          bg-gradient-to-br from-[rgb(89,23,130)] to-indigo-600 
          hover:opacity-90 transition ${
            loading ? "opacity-70 cursor-not-allowed" : ""
          }`}
      >
        {loading ? "Updating..." : "Set Password"}
      </button>

      {/* Link to Login */}
      <p className="text-sm text-gray-500 mt-6">
        Login page{" "}
        <a
          href="/login"
          className="text-[rgb(89,23,130)] font-medium hover:underline"
        >
          Login
        </a>
      </p>
    </form>
  );
}
