"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PhotoInput } from "@/components/photo-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { keys, useGallery } from "@/lib/queries";

/** Add and remove the public before/after results shown on the home page. */
export function GalleryManager() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Results gallery</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          These photos are public on the website. Only upload with the patient&apos;s written consent.
        </p>
      </div>
      <UploadForm />
      <GalleryList />
    </div>
  );
}

function UploadForm() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [before, setBefore] = useState<File>();
  const [after, setAfter] = useState<File>();
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const upload = useMutation({
    mutationFn: api.uploadGallery,
    onSuccess: () => {
      toast.success("Added to the gallery");
      setTitle("");
      setBefore(undefined);
      setAfter(undefined);
      setErrors({});
      qc.invalidateQueries({ queryKey: keys.gallery });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      toast.error(err.message);
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = {
      title: title.trim().length < 2 ? "Add a short title" : undefined,
      before: before ? undefined : "Add the before photo",
      after: after ? undefined : "Add the after photo",
    };
    setErrors(next);
    if (next.title || next.before || next.after) return;
    upload.mutate({ title: title.trim(), before: before!, after: after! });
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-xl border bg-card p-5">
      <h2 className="font-sans text-base font-semibold">Add a result</h2>
      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_auto_auto]">
        <div>
          <Label htmlFor="g-title" className="mb-2">
            Title
          </Label>
          <Input id="g-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Acne treatment, 12 weeks" aria-invalid={Boolean(errors.title)} />
          {errors.title && <p className="mt-1.5 text-sm text-destructive">{errors.title}</p>}
        </div>
        <div className="w-full md:w-44">
          <Label className="mb-2">Before</Label>
          <PhotoInput value={before} onChange={setBefore} hint="Before photo" error={errors.before} onError={(m) => setErrors((e) => ({ ...e, before: m }))} />
        </div>
        <div className="w-full md:w-44">
          <Label className="mb-2">After</Label>
          <PhotoInput value={after} onChange={setAfter} hint="After photo" error={errors.after} onError={(m) => setErrors((e) => ({ ...e, after: m }))} />
        </div>
      </div>
      <Button type="submit" className="mt-5" disabled={upload.isPending}>
        {upload.isPending && <Loader2 className="animate-spin" />}
        Add to gallery
      </Button>
    </form>
  );
}

function GalleryList() {
  const qc = useQueryClient();
  const { data, isPending } = useGallery();
  const remove = useMutation({
    mutationFn: api.deleteGallery,
    onSuccess: () => {
      toast.success("Removed from the gallery");
      qc.invalidateQueries({ queryKey: keys.gallery });
    },
    onError: (err) => toast.error(err.message),
  });

  if (isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/2] rounded-xl" />
        ))}
      </div>
    );
  }
  if (!data?.length) return <p className="text-muted-foreground">No results yet. Add the first one above.</p>;

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((item) => (
        <li key={item.id} className="overflow-hidden rounded-xl border bg-card">
          <div className="grid grid-cols-2 gap-px bg-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.beforeUrl} alt="Before" loading="lazy" className="aspect-[3/4] w-full object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.afterUrl} alt="After" loading="lazy" className="aspect-[3/4] w-full object-cover" />
          </div>
          <div className="flex items-center justify-between gap-2 p-3">
            <span className="text-sm font-medium">{item.title}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${item.title}`}
              disabled={remove.isPending && remove.variables === item.id}
              onClick={() => {
                if (window.confirm(`Remove "${item.title}" from the website?`)) remove.mutate(item.id);
              }}
            >
              <Trash2 />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
