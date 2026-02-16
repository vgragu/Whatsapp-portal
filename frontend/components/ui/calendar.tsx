"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  getLocalTimeZone,
  today,
  isSameDay,
  parseDate,
  CalendarDate,
} from "@internationalized/date";

import { useDateFormatter } from "react-aria";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface CalendarProps {
  selected?: Date | null;
  onSelect?: (date: Date | null) => void;
}

export function Calendar({ selected, onSelect }: CalendarProps) {
  const [current, setCurrent] = React.useState<CalendarDate>(() =>
    selected ? parseDate(formatDateToISO(selected)) : today(getLocalTimeZone())
  );

  const formatter = useDateFormatter({
    dateStyle: "long",
  });

  const weeks = getWeeks(current);

  function handleSelect(jsDate: Date) {
    onSelect?.(jsDate);
  }

  return (
    <div className="w-full">
      {/* Month Header */}
      <div className="flex items-center justify-between mb-2">
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setCurrent(current.subtract({ months: 1 }))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="text-white font-medium">
          {formatter.format(current.toDate(getLocalTimeZone()))}
        </div>

        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setCurrent(current.add({ months: 1 }))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Week Headers */}
      <div className="grid grid-cols-7 text-center text-sm text-gray-400 mb-2">
        {["S", "M", "T", "W", "T", "F", "S"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1">
        {weeks.map((week, i) =>
          week.map((day, j) => {
            const jsDate = day?.toDate(getLocalTimeZone());

            const isSelected =
              selected &&
              jsDate &&
              isSameDay(
                parseDate(formatDateToISO(selected)),
                day as CalendarDate
              );

            return (
              <button
                key={`${i}-${j}`}
                disabled={!jsDate}
                onClick={() => jsDate && handleSelect(jsDate)}
                className={cn(
                  "h-9 w-9 rounded-md flex items-center justify-center",
                  !jsDate && "opacity-30 cursor-default",
                  isSelected
                    ? "bg-purple-600 text-white"
                    : "hover:bg-zinc-700 text-gray-200"
                )}
              >
                {jsDate?.getDate()}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/* Convert JS Date → YYYY-MM-DD */
function formatDateToISO(jsDate: Date) {
  return `${jsDate.getFullYear()}-${String(jsDate.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(jsDate.getDate()).padStart(2, "0")}`;
}

/* Build Calendar Grid */
function getWeeks(month: CalendarDate) {
  const firstDay = month.set({ day: 1 });
  const start = firstDay.subtract({
    days: firstDay.toDate(getLocalTimeZone()).getDay(),
  });

  const weeks = [];
  let current = start;

  for (let w = 0; w < 6; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      week.push(current.month === month.month ? current : null);
      current = current.add({ days: 1 });
    }
    weeks.push(week);
  }

  return weeks;
}
