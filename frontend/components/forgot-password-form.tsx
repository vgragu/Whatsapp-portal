"use client";

import axios from "axios";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ForgotPasswordForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCheckEmail = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      setError("Please enter your email address.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/auth/check-email`,
        { email }
      );
      if (res.status === 201) {
        router.push(`/set-password?email=${encodeURIComponent(email)}`);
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
    <form onSubmit={handleCheckEmail} className="space-y-4">
      {/* Email Input */}
      <div>
        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 ${
            error
              ? "border-red-500 focus:ring-red-400"
              : "border-gray-300 focus:ring-[rgb(89,23,130)]"
          }`}
        />
        {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={loading}
        className={`w-full py-2 font-semibold rounded-md text-white 
          bg-gradient-to-br from-[rgb(89,23,130)] to-indigo-600 
          hover:opacity-90 transition ${
            loading ? "opacity-70 cursor-not-allowed" : ""
          }`}
      >
        {loading ? "Checking..." : "Check Email"}
      </button>

      {/* Link to Login */}
      <p className="text-sm text-gray-500 mt-6">
        Remember your password?{" "}
        <a
          href="/login"
          className="text-[rgb(89,23,130)] font-medium hover:underline"
        >
          Login here
        </a>
      </p>
    </form>
  );
}
