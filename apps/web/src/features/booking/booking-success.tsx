"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { formatDisplayDate, type BookingResponse } from "@smile/shared";
import { Button } from "@/components/ui/button";
import { clinic } from "@/lib/clinic";

interface Props {
  booking: BookingResponse & { name: string; phone: string };
  onBookAnother: () => void;
}

/** Confirmation screen. The token number is the hero: it's what patients need to remember. */
export function BookingSuccess({ booking, onBookAnother }: Props) {
  const slot = clinic.slots.find((s) => s.id === booking.slot);
  const digits = booking.phone.replace(/\D/g, "").slice(-10);

  return (
    <div role="status" className="mx-auto max-w-lg text-center">
      <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden />
      <h2 className="mt-4 text-3xl font-semibold">You&apos;re booked, {booking.name.split(" ")[0]}</h2>

      <div className="mt-8 rounded-2xl border bg-card px-6 py-8">
        <div className="text-sm text-muted-foreground">Your token</div>
        <div className="font-heading text-7xl leading-none font-semibold text-primary">#{booking.token}</div>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-6 text-left">
          <div>
            <dt className="text-sm text-muted-foreground">Day</dt>
            <dd className="font-medium">{formatDisplayDate(booking.date, { weekday: "long", month: "long" })}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Time</dt>
            <dd className="font-medium">
              {slot?.label}, {slot?.time}
            </dd>
          </div>
        </dl>
      </div>

      <p className="mt-6 text-muted-foreground">
        A confirmation is on its way to WhatsApp at +91 {digits}. We&apos;ll remind you the evening before; reply 1 to
        confirm or 2 to cancel.
      </p>

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg" variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
        <Button size="lg" variant="ghost" onClick={onBookAnother}>
          Book for someone else
        </Button>
      </div>
    </div>
  );
}
