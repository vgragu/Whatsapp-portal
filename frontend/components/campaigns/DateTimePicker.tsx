"use client";

import { useState } from "react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";

interface DateTimePickerProps {
  value: Date | null;
  onChange: (val: Date | null) => void;
}

export default function DateTimePicker({ value, onChange }: DateTimePickerProps) {
  const [open, setOpen] = useState(false);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (!selectedDate) return;

    // Prevent selecting past dates
    const dateOnly = new Date(selectedDate);
    dateOnly.setHours(0, 0, 0, 0);

    if (dateOnly < today) return; // block earlier dates

    const updated = value ?? new Date();

    updated.setFullYear(selectedDate.getFullYear());
    updated.setMonth(selectedDate.getMonth());
    updated.setDate(selectedDate.getDate());

    onChange(new Date(updated));
  };

  const updateTime = (type: "hours" | "minutes", val: number) => {
    const updated = value ? new Date(value) : new Date();

    if (type === "hours") updated.setHours(val);
    else updated.setMinutes(val);

    onChange(updated);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center justify-between w-full bg-zinc-800 border border-zinc-700 p-2 rounded"
        >
          <span>
            {value ? value.toLocaleString() : "Select date & time"}
          </span>
          <CalendarIcon className="h-5 w-5 text-gray-400" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        className="bg-zinc-900 border border-zinc-700 rounded p-4 w-auto"
        onMouseDown={(e) => e.preventDefault()} // stops form auto-submit
      >
        {/* Calendar (only JS Date allowed) */}
        <Calendar
          selected={value ?? undefined}
          onSelect={(d) => handleDateSelect(d ?? undefined)}
        />

        {/* Time Picker */}
        <div className="grid grid-cols-2 gap-2 mt-4">
          {/* Hours */}
          <select
            className="bg-zinc-800 border border-zinc-700 p-2 rounded"
            value={value?.getHours() ?? ""}
            onChange={(e) => updateTime("hours", Number(e.target.value))}
          >
            {Array.from({ length: 24 }).map((_, i) => (
              <option value={i} key={i}>
                {i.toString().padStart(2, "0")}
              </option>
            ))}
          </select>

          {/* Minutes */}
          <select
            className="bg-zinc-800 border border-zinc-700 p-2 rounded"
            value={value?.getMinutes() ?? ""}
            onChange={(e) => updateTime("minutes", Number(e.target.value))}
          >
            {Array.from({ length: 60 }).map((_, i) => (
              <option value={i} key={i}>
                {i.toString().padStart(2, "0")}
              </option>
            ))}
          </select>
        </div>
      </PopoverContent>
    </Popover>
  );
}
