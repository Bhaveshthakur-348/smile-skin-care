import { cn } from "@/lib/utils";

interface SeatDotsProps {
  capacity: number;
  booked: number;
  className?: string;
  /** Visual size of each dot. */
  size?: "sm" | "md";
}

/**
 * The site's signature motif: one dot per seat in a slot. Filled = taken,
 * hollow = free. It reads at a glance on a phone ("plenty left" vs "two
 * left") far better than a number alone, and is reused across booking and
 * the dashboard so patients and staff see capacity the same way.
 *
 * Pure markup, no state: renders on the server or client equally cheaply.
 */
export function SeatDots({ capacity, booked, className, size = "md" }: SeatDotsProps) {
  const taken = Math.min(booked, capacity);
  const remaining = capacity - taken;

  return (
    <div
      role="img"
      aria-label={`${remaining} of ${capacity} seats free`}
      // One row always: dots shrink (never wrap) when the container is narrow.
      className={cn("flex w-full min-w-0", size === "sm" ? "gap-[3px]" : "gap-1.5", className)}
    >
      {Array.from({ length: capacity }, (_, i) => (
        <span
          key={i}
          className={cn(
            "aspect-square min-w-0 flex-1 rounded-full border transition-colors",
            size === "sm" ? "max-w-2" : "max-w-2.5",
            i < taken ? "border-primary bg-primary" : "border-primary/40 bg-transparent",
          )}
        />
      ))}
    </div>
  );
}

/** Short human phrase for remaining seats, e.g. "3 seats left". */
export function seatsLeftText(remaining: number): string {
  if (remaining <= 0) return "Full";
  return remaining === 1 ? "1 seat left" : `${remaining} seats left`;
}
