"use client";

import { useIsFetching } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { addDays, formatDisplayDate, type Appointment, type SlotId } from "@smile/shared";
import { SeatDots } from "@/components/seat-dots";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { clinic } from "@/lib/clinic";
import { useLiveAppointments, useUpdateStatus } from "@/lib/queries";
import { useToday } from "@/lib/use-today";
import { AppointmentRow } from "./appointment-row";

// Dialogs are only needed after a click: load their code on demand.
const RescheduleDialog = dynamic(() => import("./reschedule-dialog").then((m) => m.RescheduleDialog));
const PhotoDialog = dynamic(() => import("./photo-dialog").then((m) => m.PhotoDialog));
const CancelDialog = dynamic(() => import("./cancel-dialog").then((m) => m.CancelDialog));

type Dialog = { kind: "reschedule" | "photo" | "cancel"; appointment: Appointment } | null;

/** Slot that is running now (IST), so reception lands on the right tab. */
function currentSlot(): SlotId {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }));
  if (hour < 13) return "morning";
  if (hour < 16) return "afternoon";
  return "evening";
}

export function AppointmentsBoard() {
  const today = useToday();
  if (!today) return null; // StaffShell shows a skeleton until the client is ready
  return <Board today={today} />;
}

function Board({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<SlotId | "all">(currentSlot);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  // Typing stays responsive on long lists: filtering runs at lower priority.
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const { data, isPending, isError, refetch, dataUpdatedAt } = useLiveAppointments(date);
  const refreshing = useIsFetching({ queryKey: ["appointments", date] }) > 0;
  const updateStatus = useUpdateStatus(date);

  const bySlot = useMemo(() => {
    const groups: Record<SlotId, Appointment[]> = { morning: [], afternoon: [], evening: [] };
    data?.forEach((a) => groups[a.slot].push(a));
    return groups;
  }, [data]);

  const visible = useMemo(() => {
    const list = tab === "all" ? (data ?? []) : bySlot[tab];
    if (!deferredQuery) return list;
    return list.filter(
      (a) => a.name.toLowerCase().includes(deferredQuery) || a.phone.includes(deferredQuery) || String(a.token) === deferredQuery.replace("#", ""),
    );
  }, [data, bySlot, tab, deferredQuery]);

  const { mutate: mutateStatus } = updateStatus;
  const changeStatus = useCallback(
    (a: Appointment, status: Appointment["status"]) =>
      mutateStatus(
      { id: a.id, status },
      {
        onSuccess: () => toast.success(`#${a.token} ${a.name}: ${status === "cancelled" ? "cancelled" : `marked ${status}`}`),
        onError: (err) => toast.error(err.message),
      },
    ),
    [mutateStatus],
  );

  // Stable row handlers so memoised rows skip re-rendering.
  const onRowStatus = useCallback(
    (a: Appointment, s: Appointment["status"]) => (s === "cancelled" ? setDialog({ kind: "cancel", appointment: a }) : changeStatus(a, s)),
    [changeStatus],
  );
  const onRowReschedule = useCallback((a: Appointment) => setDialog({ kind: "reschedule", appointment: a }), []);
  const onRowPhoto = useCallback((a: Appointment) => setDialog({ kind: "photo", appointment: a }), []);

  return (
    <div className="space-y-6">
      {/* Date navigation */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
            <ChevronRight />
          </Button>
        </div>
        <h1 className="font-heading text-2xl font-semibold">
          {date === today ? "Today, " : ""}
          {formatDisplayDate(date, { weekday: "long", month: "long" })}
        </h1>
        <div className="ml-auto flex items-center gap-2">
          {date !== today && (
            <Button variant="outline" onClick={() => setDate(today)}>
              Today
            </Button>
          )}
          <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-auto" aria-label="Pick a date" />
        </div>
      </div>

      {/* Per-slot capacity summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        {clinic.slots.map((s) => {
          const list = bySlot[s.id];
          const active = list.filter((a) => a.status !== "cancelled");
          const waiting = list.filter((a) => a.status === "arrived").length;
          const done = list.filter((a) => a.status === "done").length;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setTab(s.id)}
              className="rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/50 data-[active=true]:border-primary"
              data-active={tab === s.id}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">{s.label}</span>
                <span className="text-sm text-muted-foreground">
                  {active.length}/{s.capacity}
                </span>
              </div>
              {isPending ? <Skeleton className="mt-3 h-2 w-full" /> : <SeatDots capacity={s.capacity} booked={active.length} size="sm" className="mt-3" />}
              <div className="mt-3 text-sm text-muted-foreground">
                {waiting} waiting, {done} done
              </div>
            </button>
          );
        })}
      </div>

      {/* List controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as SlotId | "all")}>
          <TabsList>
            {clinic.slots.map((s) => (
              <TabsTrigger key={s.id} value={s.id}>
                {s.label} <span className="text-muted-foreground">{bySlot[s.id].length}</span>
              </TabsTrigger>
            ))}
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, phone or token" className="pl-8" aria-label="Search appointments" />
        </div>
        <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          {dataUpdatedAt > 0 && <span>Updated {new Date(dataUpdatedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>}
          <Button variant="ghost" size="icon-sm" onClick={() => refetch()} aria-label="Refresh list" disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          </Button>
        </div>
      </div>

      {/* The list */}
      <div className="overflow-hidden rounded-xl border bg-card">
        {isPending ? (
          <div className="divide-y">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 p-4">
                <Skeleton className="size-11 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-64" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center">
            <p className="text-muted-foreground">The list couldn&apos;t load.</p>
            <Button variant="outline" className="mt-4" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-muted-foreground">
            {deferredQuery ? "No appointment matches that search." : "No appointments in this slot yet. New bookings appear here automatically."}
          </p>
        ) : (
          <ul className="divide-y">
            {visible.map((a) => (
              <AppointmentRow
                key={a.id}
                appointment={a}
                showSlot={tab === "all"}
                onStatus={onRowStatus}
                onReschedule={onRowReschedule}
                onPhoto={onRowPhoto}
              />
            ))}
          </ul>
        )}
      </div>

      {dialog?.kind === "reschedule" && <RescheduleDialog appointment={dialog.appointment} today={today} onClose={() => setDialog(null)} />}
      {dialog?.kind === "photo" && <PhotoDialog appointment={dialog.appointment} onClose={() => setDialog(null)} />}
      {dialog?.kind === "cancel" && (
        <CancelDialog
          appointment={dialog.appointment}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            changeStatus(dialog.appointment, "cancelled");
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
