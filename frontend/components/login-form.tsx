"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import axios from "axios";

export default function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {}
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setErrors({});

    const newErrors: { email?: string; password?: string } = {};
    if (!email) newErrors.email = "Please enter your email address.";
    if (!password) newErrors.password = "Please enter your password.";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      const res = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/auth/login`,
        { email, password }
      );

      const data = res.data;

      if (data.accessToken) {
        localStorage.setItem("token", data.accessToken);

        router.push("/");
      }
    } catch (err: unknown) {
      const newErrors: { email?: string; password?: string } = {};

      if (axios.isAxiosError(err)) {
        const msg = err.response?.data?.message?.toLowerCase() || "";

        if (msg.includes("email")) {
          newErrors.email = "Invalid email address";
        }
        if (msg.includes("password")) {
          newErrors.password = "Invalid password";
        }

        if (!msg.includes("email") && !msg.includes("password")) {
          newErrors.email = "Invalid email address";
          newErrors.password = "Invalid password";
        }
      } else if (err instanceof Error) {
        newErrors.email = err.message;
      } else {
        newErrors.email = "Something went wrong";
      }

      setErrors(newErrors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Welcome Back!</h2>

      <form className="space-y-4" onSubmit={handleSubmit}>
        {/* Email */}
        <div>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 ${
              errors.email
                ? "border-red-500 focus:ring-red-400"
                : "border-gray-300 focus:ring-[rgb(89,23,130)]"
            }`}
          />
          {errors.email && (
            <p className="text-red-500 text-sm mt-1">{errors.email}</p>
          )}
        </div>

        {/* Password */}
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 ${
              errors.password
                ? "border-red-500 focus:ring-red-400"
                : "border-gray-300 focus:ring-[rgb(89,23,130)]"
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
          >
            {showPassword ? <FaEyeSlash /> : <FaEye />}
          </button>
          {errors.password && (
            <p className="text-red-500 text-sm mt-1">{errors.password}</p>
          )}
        </div>

        {/* Login Button */}
        <button
          disabled={loading}
          className={`w-full py-2 font-semibold rounded-md text-white 
            bg-gradient-to-br from-[rgb(89,23,130)] to-indigo-600 
            hover:opacity-90 transition ${
              loading ? "opacity-70 cursor-not-allowed" : ""
            }`}
        >
          {loading ? "Logging in..." : "Login Now"}
        </button>
      </form>

      {/* Forgot Password */}
      <p className="text-sm text-gray-500 mt-6">
        Forgot password?{" "}
        <Link
          href="/forgot-password"
          className="text-[rgb(89,23,130)] font-medium hover:underline"
        >
          Click here
        </Link>
      </p>
    </>
  );
}
