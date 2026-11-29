"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { addDays, formatDisplayDate, weekdayOf } from "@smile/shared";
import { clinic } from "@/lib/clinic";
import { prefetchAvailability } from "@/lib/queries";
import { cn } from "@/lib/utils";

interface DateStripProps {
  today: string;
  value: string | undefined;
  onChange: (date: string) => void;
  invalid?: boolean;
}

/**
 * Horizontally scrolling day picker for the booking window. A row of big
 * tap targets beats a calendar popup on phones: one tap, no tiny grid.
 * Hovering/touching a day prefetches its seat counts so the switch is instant.
 */
export function DateStrip({ today, value, onChange, invalid }: DateStripProps) {
  const qc = useQueryClient();
  const days = useMemo(
    () =>
      Array.from({ length: clinic.bookingWindowDays }, (_, i) => {
        const date = addDays(today, i);
        return { date, closed: clinic.closedWeekdays.includes(weekdayOf(date)), isToday: i === 0 };
      }),
    [today],
  );

  return (
    <div
      role="radiogroup"
      aria-label="Appointment date"
      aria-invalid={invalid}
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:px-0"
    >
      {days.map(({ date, closed, isToday }) => {
        const selected = value === date;
        const [weekday, day, month] = formatDisplayDate(date).replace(",", "").split(" ");
        return (
          <button
            key={date}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${formatDisplayDate(date, { weekday: "long", month: "long" })}${closed ? ", clinic closed" : ""}`}
            disabled={closed}
            onClick={() => onChange(date)}
            onPointerEnter={() => !closed && prefetchAvailability(qc, date)}
            className={cn(
              "flex w-16 shrink-0 snap-start flex-col items-center rounded-xl border py-2.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50",
              closed && "cursor-not-allowed opacity-40 hover:border-border",
            )}
          >
            <span className={cn("text-xs", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>
              {isToday ? "Today" : weekday}
            </span>
            <span className="text-xl leading-tight font-semibold">{day}</span>
            <span className={cn("text-xs", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>
              {closed ? "Closed" : month}
            </span>
          </button>
        );
      })}
    </div>
  );
}
