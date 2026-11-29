"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { addDays, formatDisplayDate, weekdayOf } from "@smile/shared";
import { SeatDots, seatsLeftText } from "@/components/seat-dots";
import { Skeleton } from "@/components/ui/skeleton";
import { clinic } from "@/lib/clinic";
import { useAvailability } from "@/lib/queries";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

/** First day (from tomorrow) the clinic is open. Today is skipped: same-day slots are often gone. */
function nextOpenDate(today: string): string {
  let date = addDays(today, 1);
  for (let i = 0; i < 7 && clinic.closedWeekdays.includes(weekdayOf(date)); i++) date = addDays(date, 1);
  return date;
}

/**
 * Hero card with live seat counts for the next open day. Each row deep-links
 * into the booking form with the date and slot already chosen.
 */
export function NextSlots() {
  const today = useToday();
  const date = today ? nextOpenDate(today) : null;
  const { data, isPending, isError } = useAvailability(date);

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-[0_1px_0_0_var(--border),0_12px_32px_-16px_oklch(0.3_0.05_190/0.25)] sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {date ? `Seats for ${formatDisplayDate(date, { weekday: "long" })}` : "Seats tomorrow"}
        </h2>
        <Link href="/book/" className="text-sm text-primary hover:underline">
          Other days
        </Link>
      </div>

      <ul className="divide-y">
        {clinic.slots.map((slot) => {
          const s = data?.slots.find((x) => x.slot === slot.id);
          const full = s ? s.remaining <= 0 : false;
          return (
            <li key={slot.id}>
              <Link
                href={date ? `/book/?date=${date}&slot=${slot.id}` : "/book/"}
                aria-disabled={full}
                className={cn(
                  "group -mx-2 flex items-center gap-4 rounded-lg px-2 py-3.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  full ? "pointer-events-none opacity-50" : "hover:bg-accent",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{slot.label}</span>
                    <span className="text-sm text-muted-foreground">{slot.time}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    {isPending ? (
                      <Skeleton className="h-2.5 w-40" />
                    ) : isError || !s ? (
                      <span className="text-sm text-muted-foreground">Seat count unavailable</span>
                    ) : (
                      <>
                        <SeatDots capacity={s.capacity} booked={s.booked} size="sm" />
                        <span className={cn("shrink-0 text-sm", s.remaining <= 3 ? "font-medium text-secondary-foreground" : "text-muted-foreground")}>
                          {seatsLeftText(s.remaining)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
