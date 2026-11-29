"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { formatDisplayDate, type Appointment, type SlotId } from "@smile/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateStrip } from "@/features/booking/date-strip";
import { SlotPicker } from "@/features/booking/slot-picker";
import { clinic } from "@/lib/clinic";
import { useReschedule } from "@/lib/queries";

interface Props {
  appointment: Appointment;
  today: string;
  onClose: () => void;
}

/** Move an appointment, reusing the patient-facing date + slot pickers (same seat dots). */
export function RescheduleDialog({ appointment: a, today, onClose }: Props) {
  const [date, setDate] = useState<string>();
  const [slot, setSlot] = useState<SlotId>();
  const reschedule = useReschedule();
  const current = clinic.slots.find((s) => s.id === a.slot)?.label;

  function save() {
    if (!date || !slot) return;
    reschedule.mutate(
      { id: a.id, input: { date, slot } },
      {
        onSuccess: (updated) => {
          toast.success(`${a.name} moved to ${formatDisplayDate(updated.date)}, token #${updated.token}`);
          onClose();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{a.status === "cancelled" ? `Book ${a.name} again` : `Reschedule ${a.name}`}</DialogTitle>
          <DialogDescription>
            Now: {formatDisplayDate(a.date)}, {current}, token #{a.token}. The patient gets the new time on WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-5">
          <DateStrip today={today} value={date} onChange={(d) => (setDate(d), setSlot(undefined))} />
          <SlotPicker date={date} value={slot} onChange={setSlot} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={save} disabled={!date || !slot || reschedule.isPending}>
            {reschedule.isPending && <Loader2 className="animate-spin" />}
            Move appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
