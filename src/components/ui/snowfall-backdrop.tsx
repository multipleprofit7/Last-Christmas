import React from "react";

const FLAKES = [
  { left: "5%", size: 2.5, dur: "16s", delay: "0s" },
  { left: "14%", size: 2, dur: "21s", delay: "2.5s" },
  { left: "24%", size: 3.5, dur: "18s", delay: "4.5s" },
  { left: "35%", size: 2, dur: "23s", delay: "1s" },
  { left: "46%", size: 3, dur: "17s", delay: "6s" },
  { left: "57%", size: 2, dur: "20s", delay: "3s" },
  { left: "68%", size: 3, dur: "19s", delay: "5.5s" },
  { left: "79%", size: 2.5, dur: "22s", delay: "2s" },
  { left: "89%", size: 3.5, dur: "17.5s", delay: "7s" },
  { left: "95%", size: 2, dur: "24s", delay: "3.5s" },
];

export function SnowfallBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
    >
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className="snowflake"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDuration: f.dur,
            animationDelay: f.delay,
          }}
        />
      ))}
    </div>
  );
}
