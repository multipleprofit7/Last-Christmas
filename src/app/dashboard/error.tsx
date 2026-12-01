"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-12 h-12 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444] mb-4">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h2 className="text-lg font-semibold text-[var(--text-main)]">
        Something went wrong
      </h2>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)] max-w-md">
        {error.message || "An unexpected error occurred while loading this view."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Try Again
      </button>
    </div>
  );
}
