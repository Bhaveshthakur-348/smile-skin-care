/**
 * TanStack Query hooks. All server state goes through here so caching,
 * deduping and refetch rules live in ONE place instead of in components.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { Appointment, AppointmentStatus, RescheduleInput } from "@smile/shared";
import { api } from "@/lib/api";

/** Query keys in one object: no typos, easy invalidation. */
export const keys = {
  availability: (date: string) => ["availability", date] as const,
  gallery: ["gallery"] as const,
  showcase: ["showcase"] as const,
  adminShowcase: ["showcase", "admin"] as const,
  me: ["me"] as const,
  changes: ["changes"] as const,
  appointments: (date: string) => ["appointments", date] as const,
  allAppointments: ["appointments"] as const,
};

// ---------- public ----------

export function useAvailability(date: string | null) {
  return useQuery({
    queryKey: keys.availability(date ?? ""),
    queryFn: () => api.getAvailability(date!),
    enabled: Boolean(date),
    staleTime: 30_000, // seats change slowly; avoid refetching on every click
  });
}

/** Warm the cache for a date the user is likely to pick next (e.g. on hover). */
export function prefetchAvailability(qc: QueryClient, date: string) {
  return qc.prefetchQuery({ queryKey: keys.availability(date), queryFn: () => api.getAvailability(date), staleTime: 30_000 });
}

export function useGallery() {
  return useQuery({ queryKey: keys.gallery, queryFn: api.getGallery, staleTime: 5 * 60_000 });
}

/** Home page cards. Cached for 5 minutes; staff edits invalidate it right away. */
export function useShowcase() {
  return useQuery({ queryKey: keys.showcase, queryFn: api.getShowcase, staleTime: 5 * 60_000 });
}

// ---------- staff ----------

/** Every home page card, hidden ones included, for the dashboard editor. */
export function useAdminShowcase() {
  return useQuery({ queryKey: keys.adminShowcase, queryFn: api.listShowcaseAdmin });
}

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: api.me, retry: false, staleTime: 5 * 60_000 });
}

const POLL_MS = 60_000;

/**
 * Today's list that stays fresh all day without hammering the database:
 * poll the cheap KV "last change" stamp every 60 s (paused while the tab is
 * hidden) and refetch the real list only when the stamp moves.
 */
export function useLiveAppointments(date: string) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: keys.appointments(date), queryFn: () => api.listAppointments(date) });

  const changes = useQuery({
    queryKey: keys.changes,
    queryFn: api.getChanges,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const seen = useRef<number | null>(null);
  const lastChange = changes.data?.lastChange;
  useEffect(() => {
    if (lastChange === undefined) return;
    // First stamp is the baseline; any later movement means "something new".
    if (seen.current !== null && lastChange !== seen.current) {
      qc.invalidateQueries({ queryKey: keys.allAppointments });
    }
    seen.current = lastChange;
  }, [lastChange, qc]);

  return list;
}

/**
 * Status change with an optimistic update: the row changes instantly, and
 * rolls back with an error toast if the server says no.
 */
export function useUpdateStatus(date: string) {
  const qc = useQueryClient();
  const key = keys.appointments(date);

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) => api.updateStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Appointment[]>(key);
      qc.setQueryData<Appointment[]>(key, (list) => list?.map((a) => (a.id === id ? { ...a, status } : a)));
      return { previous };
    },
    onError: (_err, _vars, ctx) => qc.setQueryData(key, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useReschedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RescheduleInput }) => api.reschedule(id, input),
    // The appointment may have moved between days: refresh every cached list + seat counts.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.allAppointments });
      qc.invalidateQueries({ queryKey: ["availability"] });
    },
  });
}
