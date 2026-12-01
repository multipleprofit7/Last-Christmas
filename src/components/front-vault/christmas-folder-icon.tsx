import React from "react";

interface FolderPalette {
  backTop: string;
  backBottom: string;
  frontTop: string;
  frontBottom: string;
  stroke: string;
  badgeFill: string;
  accent: string;
  ribbon: string;
}

function getFolderPalette(category: string, customColor?: string | null): FolderPalette {
  switch (category) {
    case "PROGRAMMING_CODES":
      return {
        backTop: "#17452D",
        backBottom: "#0D1711",
        frontTop: "#1B5135",
        frontBottom: "#111E16",
        stroke: "#E8BD55",
        badgeFill: "#080D0A",
        accent: "#F5D98B",
        ribbon: "#E8BD55",
      };
    case "PRACTICAL_LABS":
      return {
        backTop: "#14532D",
        backBottom: "#0B1911",
        frontTop: "#166534",
        frontBottom: "#0F2217",
        stroke: "#F5D98B",
        badgeFill: "#080D0A",
        accent: "#22C55E",
        ribbon: "#16A34A",
      };
    case "ASSIGNMENTS":
      return {
        backTop: "#651D2D",
        backBottom: "#290D14",
        frontTop: "#7A2337",
        frontBottom: "#38111A",
        stroke: "#E8BD55",
        badgeFill: "#1F090E",
        accent: "#F5D98B",
        ribbon: "#DC2626",
      };
    case "NOTES":
    case "PRESENTATIONS":
      return {
        backTop: "#1E3A2F",
        backBottom: "#0D1711",
        frontTop: "#25493B",
        frontBottom: "#111E16",
        stroke: "#E8BD55",
        badgeFill: "#080D0A",
        accent: "#F5D98B",
        ribbon: "#E8BD55",
      };
    case "PROJECTS":
      return {
        backTop: "#3B2F13",
        backBottom: "#17140B",
        frontTop: "#17452D",
        frontBottom: "#101B14",
        stroke: "#F5D98B",
        badgeFill: "#080D0A",
        accent: "#E8BD55",
        ribbon: "#E8BD55",
      };
    default:
      return {
        backTop: "#17251C",
        backBottom: "#0B120E",
        frontTop: "#1E3024",
        frontBottom: "#111E16",
        stroke: customColor || "#E8BD55",
        badgeFill: "#080D0A",
        accent: "#E8BD55",
        ribbon: "#651D2D",
      };
  }
}

export function ChristmasFolderIcon({
  category = "OTHER_RESOURCES",
  color,
  size = "lg",
  className = "",
}: {
  category?: string;
  color?: string | null;
  size?: "md" | "lg" | "xl";
  className?: string;
}) {
  const pal = getFolderPalette(category, color);
  const uid = React.useId().replace(/:/g, "");
  const dim =
    size === "xl"
      ? "w-24 h-20"
      : size === "md"
        ? "w-14 h-12"
        : "w-20 h-16";

  return (
    <svg
      viewBox="0 0 120 96"
      fill="none"
      aria-hidden="true"
      className={`${dim} drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)] ${className}`}
    >
      <defs>
        <linearGradient id={`back-${uid}`} x1="0" y1="8" x2="112" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.backTop} />
          <stop offset="100%" stopColor={pal.backBottom} />
        </linearGradient>
        <linearGradient id={`front-${uid}`} x1="10" y1="26" x2="112" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.frontTop} />
          <stop offset="100%" stopColor={pal.frontBottom} />
        </linearGradient>
      </defs>

      {/* Folder Back + Tab */}
      <path
        d="M10 18C10 12.477 14.477 8 20 8H44.5C47.7 8 50.7 9.5 52.6 12.1L56.4 17.2C57.5 18.7 59.3 19.5 61.1 19.5H100C105.523 19.5 110 23.977 110 29.5V78C110 83.523 105.523 88 100 88H20C14.477 88 10 83.523 10 78V18Z"
        fill={`url(#back-${uid})`}
        stroke={pal.stroke}
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />

      {/* Inner Frosted Paper Sheet */}
      <rect
        x="18"
        y="22"
        width="84"
        height="22"
        rx="4"
        fill="#F5F5F0"
        fillOpacity="0.12"
        stroke="#F5D98B"
        strokeOpacity="0.22"
        strokeWidth="0.9"
      />
      <line x1="26" y1="28" x2="54" y2="28" stroke="#F5D98B" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />

      {/* Front 3D Flap */}
      <path
        d="M8 34C8 29.582 11.582 26 16 26H104C108.418 26 112 29.582 112 34L109 78C108.6 83.6 104 88 98.4 88H21.6C16 88 11.4 83.6 11 78L8 34Z"
        fill={`url(#front-${uid})`}
        stroke={pal.stroke}
        strokeOpacity="0.72"
        strokeWidth="1.5"
      />

      {/* Top Golden Edge Highlight */}
      <path
        d="M14 27.5H106"
        stroke="#F5D98B"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Subtle Gift-Ribbon Vertical Accent */}
      <rect
        x="86"
        y="26.8"
        width="5"
        height="60.4"
        fill={pal.ribbon}
        fillOpacity="0.25"
      />

      {/* Star Ornament Seal */}
      <circle
        cx="88.5"
        cy="56"
        r="9.5"
        fill={pal.badgeFill}
        fillOpacity="0.72"
        stroke={pal.stroke}
        strokeOpacity="0.65"
        strokeWidth="1.1"
      />
      <path
        d="M88.5 50.5L90.1 54.1L94 54.5L91 57.1L91.9 60.9L88.5 58.9L85.1 60.9L86 57.1L83 54.5L86.9 54.1L88.5 50.5Z"
        fill={pal.accent}
      />
    </svg>
  );
}
