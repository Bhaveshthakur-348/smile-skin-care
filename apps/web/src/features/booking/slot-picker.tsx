"use client";

import type { SlotId } from "@smile/shared";
import { SeatDots, seatsLeftText } from "@/components/seat-dots";
import { Skeleton } from "@/components/ui/skeleton";
import { clinic } from "@/lib/clinic";
import { useAvailability } from "@/lib/queries";
import { cn } from "@/lib/utils";

interface SlotPickerProps {
  date: string | undefined;
  value: SlotId | undefined;
  onChange: (slot: SlotId) => void;
  invalid?: boolean;
}

/** Morning / afternoon / evening choice with live seats shown as dots. */
export function SlotPicker({ date, value, onChange, invalid }: SlotPickerProps) {
  const { data, isPending, isError, refetch } = useAvailability(date ?? null);

  if (!date) return <p className="text-sm text-muted-foreground">Choose a date first.</p>;
  if (isError) {
    return (
      <p className="text-sm text-destructive">
        Seat counts couldn&apos;t load.{" "}
        <button type="button" className="underline" onClick={() => refetch()}>
          Try again
        </button>
      </p>
    );
  }

  return (
    <div role="radiogroup" aria-label="Time slot" aria-invalid={invalid} className="grid gap-3 sm:grid-cols-3">
      {clinic.slots.map((slot) => {
        const s = data?.slots.find((x) => x.slot === slot.id);
        const full = s ? s.remaining <= 0 : false;
        const selected = value === slot.id;
        return (
          <button
            key={slot.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={isPending || full}
            onClick={() => onChange(slot.id)}
            className={cn(
              "rounded-xl border bg-card p-4 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected ? "border-primary ring-1 ring-primary" : "hover:border-primary/50",
              full && "cursor-not-allowed opacity-50 hover:border-border",
            )}
          >
            <div className="font-semibold">{slot.label}</div>
            <div className="text-sm text-muted-foreground">{slot.time}</div>
            <div className="mt-3 min-h-10">
              {isPending || !s ? (
                <Skeleton className="h-6 w-full" />
              ) : (
                <>
                  <SeatDots capacity={s.capacity} booked={s.booked} size="sm" />
                  <div className={cn("mt-2 text-sm", s.remaining <= 3 ? "font-medium text-secondary-foreground" : "text-muted-foreground")}>
                    {seatsLeftText(s.remaining)}
                  </div>
                </>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
