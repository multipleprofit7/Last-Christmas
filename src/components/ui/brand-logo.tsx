import React from "react";

export function BrandLogo({
  size = "md",
  showWordmark = true,
}: {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
}) {
  const dim = size === "sm" ? "w-8 h-8" : size === "lg" ? "w-11 h-11" : "w-9 h-9";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${dim} rounded-xl bg-gradient-to-br from-[#17452D] via-[#111E16] to-[#080D0A] border border-[#E8BD55]/45 flex items-center justify-center shadow-md shadow-black/40 shrink-0 relative`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-5 h-5"
          aria-hidden="true"
        >
          <path
            d="M12 3.2L16.2 9H13.6L17.4 13.8H14.4L18.2 18.2H5.8L9.6 13.8H6.6L10.4 9H7.8L12 3.2Z"
            fill="url(#treeGrad)"
            stroke="#E8BD55"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M12 18.2V21.2M9.5 21.2H14.5"
            stroke="#E8BD55"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="2.7" r="1.25" fill="#F5D98B" />
          <circle cx="10.4" cy="11.4" r="0.8" fill="#E8BD55" />
          <circle cx="13.8" cy="15.4" r="0.8" fill="#DC2626" />
          <defs>
            <linearGradient id="treeGrad" x1="12" y1="3" x2="12" y2="18" gradientUnits="userSpaceOnUse">
              <stop stopColor="#16A34A" stopOpacity="0.85" />
              <stop offset="1" stopColor="#17452D" stopOpacity="0.95" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#F5F5F0] uppercase">
            LAST CHRISTMAS
          </span>
          <span className="text-[10px] text-[#E8BD55]/90 tracking-wide mt-0.5">
            Dark Winter Academic Vault
          </span>
        </div>
      )}
    </div>
  );
}
