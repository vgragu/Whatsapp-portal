"use client";

import React from "react";

/* ----------------------------------------------------- */
/* SelectedDays Component                                 */
/* ----------------------------------------------------- */

interface SelectedDaysProps {
  days?: number[] | null;   // FIXED: backend gives number[]
  mode?: string;            // FIXED: backend sends string like "daily"/"weekly"
  className?: string;
}

// Optional mapping (1–7 or backend format)
const dayLabels: Record<number, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

export function SelectedDays({ days, mode, className }: SelectedDaysProps) {
  // If there is no restriction
  if (!days || days.length === 0) {
    return <span className={`text-gray-400 ${className ?? ""}`}>Any day</span>;
  }

  return (
    <div className={`flex flex-wrap gap-1 ${className ?? ""}`}>
      {days.map((day) => (
        <span
          key={day}
          className="px-2 py-1 text-xs rounded-md bg-primary"
        >
          {dayLabels[day] ?? day}
        </span>
      ))}
    </div>
  );
}

/* ----------------------------------------------------- */
/* DelayDisplay Component                                 */
/* ----------------------------------------------------- */

interface DelayDisplayProps {
  delay?: number | null;
  className?: string;
}

export function DelayDisplay({ delay }: { delay: number }) {
  if (!delay || delay === 0) {
    return <span>Immediately</span>;
  }

  const future = new Date(Date.now() + delay * 60000);

  const formatted = future.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false, // ← 24-hour format
  });

  return <span>{formatted}</span>;
}