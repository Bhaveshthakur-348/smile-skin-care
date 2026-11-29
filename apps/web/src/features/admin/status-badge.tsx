import type { AppointmentStatus } from "@smile/shared";
import { cn } from "@/lib/utils";

const LABEL: Record<AppointmentStatus, string> = {
  booked: "Booked",
  arrived: "Arrived",
  done: "Done",
  cancelled: "Cancelled",
};

const STYLE: Record<AppointmentStatus, string> = {
  booked: "bg-status-booked/12 text-status-booked",
  arrived: "bg-status-arrived/15 text-[oklch(0.5_0.12_70)]",
  done: "bg-status-done/12 text-status-done",
  cancelled: "bg-status-cancelled/12 text-status-cancelled line-through",
};

/** Colour-coded status pill. Colour is never the only signal: the label is always shown. */
export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", STYLE[status])}>
      {LABEL[status]}
    </span>
  );
}
