"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send reset link.");
      } else {
        setMessage(data.message);
        if (data.devResetUrl) {
          setDevResetUrl(data.devResetUrl);
        }
      }
    } catch {
      setError("Network error while requesting reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090F] text-[#F5F3FF] subtle-grid-bg flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Link href="/">
            <BrandLogo size="lg" />
          </Link>
        </div>

        <div className="rounded-2xl bg-[#161622] border border-white/[0.08] p-6 sm:p-8 shadow-2xl">
          <h1 className="text-xl font-semibold">Reset your password</h1>
          <p className="text-sm text-[#9695A8] mt-1 mb-6">
            Enter your account email and we will generate a secure password
            reset link.
          </p>

          {error && (
            <div className="mb-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3.5 py-2.5 text-xs text-[#EF4444]">
              {error}
            </div>
          )}

          {message ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
                <div className="text-sm text-[#F5F3FF]">
                  <p>{message}</p>
                  {devResetUrl && (
                    <div className="mt-3 pt-3 border-t border-[#22C55E]/20">
                      <p className="text-xs text-[#9695A8] mb-1.5">
                        Local development reset link:
                      </p>
                      <Link
                        href={devResetUrl}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A78BFA] hover:underline"
                      >
                        Proceed to Password Reset
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9695A8] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9695A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="w-full rounded-xl bg-[#11111B] border border-white/[0.08] focus:border-[#A78BFA] focus:outline-none pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-medium text-sm py-2.5 transition-colors disabled:opacity-60"
              >
                {loading ? "Generating Link..." : "Send Reset Link"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-[#9695A8] hover:text-[#F5F3FF]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
