"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { PHOTO_MIME_TYPES, validatePhoto } from "@smile/shared";
import { Button } from "@/components/ui/button";
import { compressImage } from "@/lib/compress-image";
import { cn } from "@/lib/utils";

interface PhotoInputProps {
  value: File | undefined;
  onChange: (file: File | undefined) => void;
  /** Shown inside the drop area when empty. */
  hint?: string;
  error?: string;
  onError?: (message: string | undefined) => void;
  className?: string;
}

/**
 * Image picker with preview. Compresses the photo in the browser before it
 * is ever uploaded, then validates type and size with the shared rules.
 */
export function PhotoInput({ value, onChange, hint = "Add a photo", error, onError, className }: PhotoInputProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const preview = useObjectUrl(value);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    // Check the type before compressing (compression only accepts images).
    const typeError = validatePhoto({ type: file.type, size: 0 });
    if (typeError) return onError?.(typeError);

    setBusy(true);
    const compressed = await compressImage(file);
    setBusy(false);

    const problem = validatePhoto(compressed);
    onError?.(problem ?? undefined);
    if (!problem) onChange(compressed);
  }

  return (
    <div className={className}>
      {value && preview ? (
        <div className="relative w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected photo" className="h-32 w-32 rounded-xl border object-cover" />
          <Button
            type="button"
            size="icon-sm"
            variant="secondary"
            className="absolute -top-2 -right-2 rounded-full shadow"
            onClick={() => onChange(undefined)}
            aria-label="Remove photo"
          >
            <X />
          </Button>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={cn(
            "flex h-32 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-muted/50 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:bg-accent",
            error && "border-destructive",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <ImagePlus className="size-6" aria-hidden />
          <span>{busy ? "Preparing photo…" : hint}</span>
          <span className="text-xs">JPG, PNG or WEBP, up to 5 MB</span>
        </label>
      )}
      <input
        id={id}
        type="file"
        accept={PHOTO_MIME_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = ""; // allow choosing the same file again after removing it
        }}
      />
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** Object URL for a File that is revoked automatically (no memory leaks). */
function useObjectUrl(file: File | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!file) return setUrl(undefined);
    const u = URL.createObjectURL(file);
    // Creating the URL is a side effect that needs cleanup, so it belongs in an
    // effect (useMemo would leak it, and StrictMode would revoke a live URL).
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}
