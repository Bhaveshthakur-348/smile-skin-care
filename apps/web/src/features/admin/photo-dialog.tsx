"use client";

import { useState } from "react";
import type { Appointment } from "@smile/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

/**
 * Patient's private photo. The <img> request carries the session cookie; the
 * API refuses it without a staff login and sends `Cache-Control: no-store`.
 */
export function PhotoDialog({ appointment: a, onClose }: { appointment: Appointment; onClose: () => void }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const src = api.photoUrl(a.id);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            #{a.token} {a.name}
          </DialogTitle>
          <DialogDescription>{a.problem}</DialogDescription>
        </DialogHeader>
        <div className="relative min-h-64 overflow-hidden rounded-lg bg-muted">
          {state === "loading" && <Skeleton className="absolute inset-0" />}
          {state === "error" || !src ? (
            <p className="p-10 text-center text-muted-foreground">The photo couldn&apos;t load. It may have been removed.</p>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={`Photo shared by ${a.name}`}
              onLoad={() => setState("ready")}
              onError={() => setState("error")}
              className="mx-auto max-h-[70vh] w-auto object-contain"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
