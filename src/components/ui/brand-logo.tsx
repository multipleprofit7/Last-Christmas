import React from "react";
import { Code2 } from "lucide-react";

export function BrandLogo({
  size = "md",
  showWordmark = true,
}: {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}) {
  const dim = size === "sm" ? "w-7 h-7" : size === "lg" ? "w-10 h-10" : "w-8 h-8";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${dim} rounded-lg bg-[#1E293B] border border-[#3B82F6]/35 flex items-center justify-center shrink-0`}
      >
        <Code2 className="w-4 h-4 text-[#3B82F6]" />
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="text-xs sm:text-sm font-semibold tracking-wide text-[var(--text-main)]">
            LAST CHRISTMAS
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
            Academic Code Vault
          </span>
        </div>
      )}
    </div>
  );
}
