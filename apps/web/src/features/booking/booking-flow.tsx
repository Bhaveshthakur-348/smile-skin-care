"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  SLOT_IDS,
  addDays,
  bookingSchema,
  isISODate,
  weekdayOf,
  type BookingData,
  type BookingInput,
  type BookingResponse,
  type SlotId,
} from "@smile/shared";
import { PhotoInput } from "@/components/photo-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api";
import { clinic } from "@/lib/clinic";
import { keys } from "@/lib/queries";
import { useToday } from "@/lib/use-today";
import { BookingSuccess } from "./booking-success";
import { DateStrip } from "./date-strip";
import { SlotPicker } from "./slot-picker";
import { Turnstile, TURNSTILE_ENABLED } from "./turnstile";

/**
 * The whole booking journey on one screen: date → slot → details → book.
 * No multi-step wizard: fewer taps, and everything stays visible to correct.
 */
export function BookingFlow() {
  const today = useToday();
  // Wait for the client's real date before rendering pickers (see useToday).
  if (!today) return <BookingSkeleton />;
  return <BookingForm today={today} />;
}

/** Read ?date=&slot= from the home page deep links, ignoring anything invalid. */
function useInitialSelection(today: string) {
  const params = useSearchParams();
  const date = params.get("date") ?? "";
  const slot = params.get("slot") ?? "";
  const inWindow = isISODate(date) && date >= today && date <= addDays(today, clinic.bookingWindowDays - 1);
  const open = inWindow && !clinic.closedWeekdays.includes(weekdayOf(date));
  return {
    date: open ? date : undefined,
    slot: open && (SLOT_IDS as readonly string[]).includes(slot) ? (slot as SlotId) : undefined,
  };
}

function BookingForm({ today }: { today: string }) {
  const qc = useQueryClient();
  const initial = useInitialSelection(today);
  const [photo, setPhoto] = useState<File>();
  const [photoError, setPhotoError] = useState<string>();
  const [turnstileToken, setTurnstileToken] = useState<string>();
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [booked, setBooked] = useState<(BookingResponse & { name: string; phone: string }) | null>(null);

  const form = useForm<BookingInput, unknown, BookingData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { date: initial.date ?? "", slot: initial.slot, name: "", phone: "", problem: "" },
    mode: "onTouched", // validate a field after the user leaves it, not on every keystroke
  });
  const { register, control, handleSubmit, setError, setValue, formState } = form;
  // useWatch subscribes to just this field (watch() re-renders the whole form).
  const date = useWatch({ control, name: "date" });

  const booking = useMutation({
    mutationFn: (values: BookingData) =>
      // Send what the user typed; the API normalises the phone with the same schema.
      api.createBooking({ ...form.getValues(), slot: values.slot, photo, turnstileToken }),
    onSuccess: (res) => {
      setBooked({ ...res, name: form.getValues("name"), phone: form.getValues("phone") });
      qc.invalidateQueries({ queryKey: keys.availability(res.date) });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onError: (err) => {
      setTurnstileReset((n) => n + 1); // a token can only be used once
      if (err instanceof ApiError) {
        // Put server field messages next to the right inputs.
        Object.entries(err.fields ?? {}).forEach(([field, message]) => {
          if (field === "photo") setPhotoError(message);
          else setError(field as keyof BookingInput, { message });
        });
        // Seat counts are stale if the slot filled up meanwhile.
        if (err.code === "slot_full") qc.invalidateQueries({ queryKey: keys.availability(form.getValues("date")) });
      }
      toast.error(err.message);
    },
  });

  if (booked) {
    return (
      <BookingSuccess
        booking={booked}
        onBookAnother={() => {
          setBooked(null);
          form.reset({ date: "", slot: undefined, name: "", phone: "", problem: "" });
          setPhoto(undefined);
        }}
      />
    );
  }

  const needsCaptcha = TURNSTILE_ENABLED && !turnstileToken;

  return (
    <form onSubmit={handleSubmit((v) => booking.mutate(v))} noValidate className="space-y-10">
      <Step title="Choose a day" error={formState.errors.date?.message}>
        <Controller
          control={control}
          name="date"
          render={({ field, fieldState }) => (
            <DateStrip
              today={today}
              value={field.value}
              invalid={fieldState.invalid}
              onChange={(d) => {
                field.onChange(d);
                // A slot chosen for another day may be full on this one: make them re-pick.
                setValue("slot", undefined as unknown as SlotId);
              }}
            />
          )}
        />
      </Step>

      <Step title="Choose a time" error={formState.errors.slot?.message}>
        <Controller
          control={control}
          name="slot"
          render={({ field, fieldState }) => (
            <SlotPicker date={date || undefined} value={field.value} onChange={field.onChange} invalid={fieldState.invalid} />
          )}
        />
        <p className="mt-3 text-sm text-muted-foreground">
          Patients are seen in token order within the slot. You&apos;ll get your token number right after booking.
        </p>
      </Step>

      <Step title="Your details">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="name" label="Full name" error={formState.errors.name?.message}>
            <Input id="name" autoComplete="name" className="h-11" aria-invalid={Boolean(formState.errors.name)} {...register("name")} />
          </Field>
          <Field id="phone" label="WhatsApp number" hint="Your token and reminder are sent here" error={formState.errors.phone?.message}>
            <div className="flex">
              <span className="flex items-center rounded-l-lg border border-r-0 bg-muted px-3 text-sm text-muted-foreground">+91</span>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                className="h-11 rounded-l-none"
                aria-invalid={Boolean(formState.errors.phone)}
                {...register("phone")}
              />
            </div>
          </Field>
          <Field id="problem" label="What's the problem?" className="sm:col-span-2" error={formState.errors.problem?.message}>
            <Textarea
              id="problem"
              rows={3}
              placeholder="For example: pimples on cheeks for 2 months"
              aria-invalid={Boolean(formState.errors.problem)}
              {...register("problem")}
            />
          </Field>
          <div className="sm:col-span-2">
            <Label className="mb-2">Photo of the area (optional)</Label>
            <p className="mb-3 text-sm text-muted-foreground">Only the doctor can see it. It helps them prepare for your visit.</p>
            <PhotoInput value={photo} onChange={setPhoto} error={photoError} onError={setPhotoError} hint="Add a photo" className="max-w-sm" />
          </div>
        </div>
      </Step>

      <div className="space-y-4 border-t pt-8">
        <Turnstile onToken={setTurnstileToken} resetKey={turnstileReset} />
        <Button type="submit" size="lg" className="h-12 w-full text-base sm:w-auto sm:px-10" disabled={booking.isPending || needsCaptcha}>
          {booking.isPending && <Loader2 className="animate-spin" />}
          {booking.isPending ? "Booking…" : "Book appointment"}
        </Button>
        <p className="text-sm text-muted-foreground">Free to book. Consultation fee is paid at the clinic.</p>
      </div>
    </form>
  );
}

function Step({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-4 font-sans text-lg font-semibold">{title}</h2>
      {children}
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </section>
  );
}

function Field(props: { id: string; label: string; hint?: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={props.className}>
      <Label htmlFor={props.id} className="mb-2">
        {props.label}
      </Label>
      {props.children}
      {props.error ? (
        <p className="mt-1.5 text-sm text-destructive">{props.error}</p>
      ) : (
        props.hint && <p className="mt-1.5 text-sm text-muted-foreground">{props.hint}</p>
      )}
    </div>
  );
}

export function BookingSkeleton() {
  return (
    <div className="space-y-10" aria-busy>
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-16 shrink-0 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}
