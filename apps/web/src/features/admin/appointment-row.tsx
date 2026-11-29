"use client";

import { memo } from "react";
import { CalendarClock, Check, CheckCheck, Image as ImageIcon, MoreHorizontal, Phone, X } from "lucide-react";
import type { Appointment, AppointmentStatus } from "@smile/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { clinic } from "@/lib/clinic";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

interface Props {
  appointment: Appointment;
  showSlot: boolean;
  // Handlers receive the appointment, so the parent can pass ONE stable
  // function for all rows (inline arrows per row would defeat memo).
  onStatus: (appointment: Appointment, status: AppointmentStatus) => void;
  onReschedule: (appointment: Appointment) => void;
  onPhoto: (appointment: Appointment) => void;
}

/** The next step in the visit, shown as the one big button on each row. */
const NEXT_STEP: Partial<Record<AppointmentStatus, { status: AppointmentStatus; label: string }>> = {
  booked: { status: "arrived", label: "Arrived" },
  arrived: { status: "done", label: "Done" },
};

/** "919876543210" → "98765 43210" */
const displayPhone = (p: string) => p.slice(-10).replace(/(\d{5})(\d{5})/, "$1 $2");

/**
 * One appointment. Memoised: when the list refetches, only rows whose data
 * actually changed re-render (TanStack Query keeps unchanged objects identical).
 */
export const AppointmentRow = memo(function AppointmentRow({ appointment: a, showSlot, onStatus, onReschedule, onPhoto }: Props) {
  const next = NEXT_STEP[a.status];
  const cancelled = a.status === "cancelled";
  const slotLabel = clinic.slots.find((s) => s.id === a.slot)?.label;

  return (
    <li className={cn("flex items-start gap-4 p-4", cancelled && "bg-muted/40")}>
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-lg font-heading text-lg font-semibold",
          cancelled ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground",
        )}
        aria-label={`Token ${a.token}`}
      >
        {a.token}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("font-semibold", cancelled && "text-muted-foreground")}>{a.name}</span>
          <StatusBadge status={a.status} />
          {a.confirmedAt && a.status === "booked" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex items-center gap-0.5 text-xs text-status-done">
                  <CheckCheck className="size-3.5" aria-hidden /> Confirmed
                </span>
              </TooltipTrigger>
              <TooltipContent>Patient replied 1 to the WhatsApp reminder</TooltipContent>
            </Tooltip>
          )}
          {showSlot && <span className="text-xs text-muted-foreground">{slotLabel}</span>}
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.problem}</p>
        <a href={`tel:+${a.phone}`} className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <Phone className="size-3.5" aria-hidden /> {displayPhone(a.phone)}
        </a>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {a.hasPhoto && (
          <Button variant="ghost" size="icon" onClick={() => onPhoto(a)} aria-label={`View photo from ${a.name}`}>
            <ImageIcon />
          </Button>
        )}
        {next && (
          <Button size="sm" variant={a.status === "arrived" ? "default" : "outline"} onClick={() => onStatus(a, next.status)} className="hidden sm:inline-flex">
            <Check /> {next.label}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`More actions for ${a.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* On phones the main step lives here because the row is narrow. */}
            {next && (
              <DropdownMenuItem className="sm:hidden" onSelect={() => onStatus(a, next.status)}>
                <Check /> Mark {next.label.toLowerCase()}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => onReschedule(a)}>
              <CalendarClock /> {cancelled ? "Book again" : "Reschedule"}
            </DropdownMenuItem>
            {!cancelled && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => onStatus(a, "cancelled")}>
                  <X /> Cancel appointment
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
});
