"use client";

import type { Appointment } from "@smile/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  appointment: Appointment;
  onClose: () => void;
  onConfirm: () => void;
}

/** Confirmation before cancelling: it frees the seat and messages the patient. */
export function CancelDialog({ appointment: a, onClose, onConfirm }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Cancel #{a.token} {a.name}?
          </DialogTitle>
          <DialogDescription>
            The seat opens up for someone else and the patient gets a WhatsApp message. To bring them back later, use
            Book again.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Keep appointment
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Cancel appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
