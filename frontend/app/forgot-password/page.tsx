"use client";

import ForgotPasswordForm from "@/components/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="grid w-full max-w-5xl grid-cols-1 md:grid-cols-2 bg-white rounded-2xl shadow-2xl overflow-hidden min-h-[500px]">
        {/* Left Section - Branding */}
        <div className="hidden md:flex flex-col items-center justify-center bg-gradient-to-br from-[rgb(89,23,130)] to-indigo-600 text-white p-12 relative">
          <h1 className="text-4xl font-bold mb-4">
            Hello{" "}
            <span className="text-yellow-300">Nibav and Elite WhatsApp!</span>{" "}
            👋
          </h1>
          <p className="text-base text-gray-200 max-w-sm text-center leading-relaxed">
            Automate your WhatsApp conversations and save hours every day.
            Engage customers smarter, faster, and more efficiently with our
            AI-powered messaging platform.
          </p>

          {/* Background Accent */}
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top_left,_var(--tw-gradient-stops))] from-purple-900 via-transparent to-transparent"></div>
        </div>

        {/* Right Section - Forgot Password Form */}
        <div className="flex flex-col justify-center p-10">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Enter your valid email address here!
          </h2>

          <ForgotPasswordForm />
        </div>
      </div>
    </div>
  );
}
