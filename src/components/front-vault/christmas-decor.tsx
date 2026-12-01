import React from "react";

export function PineCornerDecoration({
  position = "top-left",
}: {
  position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
}) {
  const posClass =
    position === "top-left"
      ? "top-0 left-0"
      : position === "top-right"
        ? "top-0 right-0 -scale-x-100"
        : position === "bottom-left"
          ? "bottom-0 left-0 -scale-y-100"
          : "bottom-0 right-0 -scale-x-100 -scale-y-100";

  return (
    <svg
      viewBox="0 0 140 90"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute w-28 sm:w-36 h-auto opacity-65 ${posClass}`}
    >
      <path
        d="M0 10C28 16 56 26 92 14M12 0C22 24 44 46 72 52M0 32C18 38 38 42 56 34"
        stroke="#17452D"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M16 14L28 4M28 18L42 8M44 21L56 12M62 20L74 10M24 26L34 38M40 34L48 48M56 38L66 50"
        stroke="#16A34A"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="19" r="3" fill="#651D2D" stroke="#E8BD55" strokeWidth="0.9" />
      <circle cx="58" cy="21" r="2.2" fill="#E8BD55" />
      <circle cx="18" cy="34" r="2.4" fill="#651D2D" stroke="#F5D98B" strokeWidth="0.8" />
    </svg>
  );
}

export function FairyLightsStrand() {
  const bulbs = [
    { x: "8%", color: "#E8BD55", delay: "0s" },
    { x: "18%", color: "#F5D98B", delay: "0.7s" },
    { x: "29%", color: "#16A34A", delay: "1.4s" },
    { x: "40%", color: "#E8BD55", delay: "0.4s" },
    { x: "50%", color: "#DC2626", delay: "1.1s" },
    { x: "61%", color: "#F5D98B", delay: "1.8s" },
    { x: "72%", color: "#E8BD55", delay: "0.9s" },
    { x: "83%", color: "#16A34A", delay: "1.6s" },
    { x: "92%", color: "#F5D98B", delay: "0.3s" },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full h-5 overflow-hidden border-b border-[#E8BD55]/10"
    >
      <div className="absolute inset-x-0 top-1 h-px bg-gradient-to-r from-transparent via-[#E8BD55]/30 to-transparent" />
      {bulbs.map((b, i) => (
        <span
          key={i}
          className="fairy-light absolute top-1.5 w-2 h-2 rounded-full"
          style={{
            left: b.x,
            backgroundColor: b.color,
            boxShadow: `0 0 10px ${b.color}`,
            animationDelay: b.delay,
          }}
        />
      ))}
    </div>
  );
}

export function GoldenDivider() {
  return (
    <div
      aria-hidden="true"
      className="relative flex items-center justify-center my-2"
    >
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#E8BD55]/35 to-transparent" />
      <span className="absolute px-3 bg-[#080D0A] text-[#E8BD55] text-[11px] tracking-widest">
        ✦
      </span>
    </div>
  );
}
