"use client";

/**
 * Side panel to add or edit one home page card, with a live preview that uses
 * the same visuals as the website. Loaded on first use (next/dynamic).
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  SHOWCASE_ICONS,
  SHOWCASE_KINDS,
  SHOWCASE_MAX_BENEFITS,
  showcaseSchema,
  type ShowcaseCard,
  type ShowcaseData,
  type ShowcaseInput,
  type ShowcaseKind,
} from "@smile/shared";
import { PhotoInput } from "@/components/photo-input";
import {
  SHOWCASE_ICON_COMPONENTS,
  SHOWCASE_ICON_LABELS,
  ShowcaseBackground,
  ShowcaseDuration,
  ShowcaseHeadline,
  ShowcaseTagPill,
} from "@/components/showcase-visual";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api";
import { keys } from "@/lib/queries";
import { SHOWCASE_KIND_SINGULAR } from "@/lib/showcase";
import { cn } from "@/lib/utils";

/** Form values: always exactly SHOWCASE_MAX_BENEFITS benefit boxes (empty ones are dropped on save). */
function toFormValues(card: ShowcaseCard | null, kind: ShowcaseKind): ShowcaseInput {
  const benefits = [...(card?.benefits ?? [])];
  while (benefits.length < SHOWCASE_MAX_BENEFITS) benefits.push("");
  return {
    kind: card?.kind ?? kind,
    tag: card?.tag ?? "",
    icon: card?.icon ?? "sparkles",
    headline1: card?.headline1 ?? "",
    headline2: card?.headline2 ?? "",
    summary: card?.summary ?? "",
    benefits,
    duration: card?.duration ?? "",
    published: card?.published ?? true,
  };
}

interface ShowcaseEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The card to edit, or null to add a new one. */
  card: ShowcaseCard | null;
  /** Kind preselected for a new card (the tab staff were looking at). */
  defaultKind: ShowcaseKind;
}

export function ShowcaseEditor({ open, onOpenChange, card, defaultKind }: ShowcaseEditorProps) {
  const qc = useQueryClient();
  const form = useForm<ShowcaseInput, unknown, ShowcaseData>({
    resolver: zodResolver(showcaseSchema),
    defaultValues: toFormValues(card, defaultKind),
  });
  const { errors } = form.formState;

  // Photo state lives outside the form: a File isn't text, and "remove" is its own choice.
  const [image, setImage] = useState<File>();
  const [removeImage, setRemoveImage] = useState(false);
  const [imageError, setImageError] = useState<string>();

  // No reset logic needed: the manager mounts a fresh editor (new `key`) each time it opens.

  const save = useMutation({
    mutationFn: (data: ShowcaseData) => api.saveShowcase({ id: card?.id, data, image, removeImage }),
    onSuccess: () => {
      toast.success(card ? "Card updated. It's live on the website." : "Card added to the website.");
      qc.invalidateQueries({ queryKey: keys.showcase }); // also refreshes the admin list (same prefix)
      onOpenChange(false);
    },
    onError: (err) => {
      // Put server-side field messages next to the right inputs.
      if (err instanceof ApiError && err.fields) {
        for (const [field, message] of Object.entries(err.fields)) {
          if (field === "image") setImageError(message);
          else form.setError(field as keyof ShowcaseInput, { message });
        }
      }
      toast.error(err.message);
    },
  });

  // Live values for the preview.
  const values = useWatch({ control: form.control }) as ShowcaseInput;
  const previewUrl = useObjectUrl(image);
  const currentImage = removeImage ? null : (card?.imageUrl ?? null);
  const shownImage = previewUrl ?? currentImage;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* data-[side=right]: prefixes are needed to beat the sheet's own narrow default width. */}
      <SheetContent className="gap-0 overflow-x-hidden overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b">
          <SheetTitle>{card ? "Edit card" : "Add a card"}</SheetTitle>
          <SheetDescription>Shown in “Signature treatments & programmes” on the home page.</SheetDescription>
        </SheetHeader>

        <form
          id="showcase-form"
          noValidate
          onSubmit={form.handleSubmit((data) => save.mutate(data))}
          className="grid gap-6 p-4 md:grid-cols-[1fr_13rem]"
        >
          <div className="space-y-5">
            {/* Type: specialty or programme */}
            <Field label="Type">
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <div role="radiogroup" aria-label="Type" className="inline-flex rounded-lg bg-muted p-1">
                    {SHOWCASE_KINDS.map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        role="radio"
                        aria-checked={field.value === kind}
                        onClick={() => field.onChange(kind)}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                          field.value === kind ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {SHOWCASE_KIND_SINGULAR[kind]}
                      </button>
                    ))}
                  </div>
                )}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
              <Field label="Label" htmlFor="sc-tag" error={errors.tag?.message} hint="The pill at the top, e.g. Chemical Peels">
                <Input id="sc-tag" aria-invalid={Boolean(errors.tag)} {...form.register("tag")} />
              </Field>
              <Field label="Icon">
                <Controller
                  control={form.control}
                  name="icon"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger className="w-full" aria-label="Icon">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SHOWCASE_ICONS.map((icon) => {
                          const Icon = SHOWCASE_ICON_COMPONENTS[icon];
                          return (
                            <SelectItem key={icon} value={icon}>
                              <Icon /> {SHOWCASE_ICON_LABELS[icon]}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Headline, line 1" htmlFor="sc-h1" error={errors.headline1?.message}>
                <Input id="sc-h1" placeholder="Clearer skin," aria-invalid={Boolean(errors.headline1)} {...form.register("headline1")} />
              </Field>
              <Field label="Headline, line 2 (italic)" htmlFor="sc-h2" error={errors.headline2?.message}>
                <Input id="sc-h2" placeholder="one layer at a time" className="italic" {...form.register("headline2")} />
              </Field>
            </div>

            <Field
              label="Summary"
              htmlFor="sc-summary"
              error={errors.summary?.message}
              hint={`${values.summary?.length ?? 0} / 500 · shown when the card is opened`}
            >
              <Textarea id="sc-summary" rows={5} aria-invalid={Boolean(errors.summary)} {...form.register("summary")} />
            </Field>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Benefits (up to {SHOWCASE_MAX_BENEFITS}, leave extra boxes empty)</legend>
              {Array.from({ length: SHOWCASE_MAX_BENEFITS }, (_, i) => (
                <div key={i}>
                  <Input
                    aria-label={`Benefit ${i + 1}`}
                    placeholder={i === 0 ? "e.g. Back to work the same day" : undefined}
                    aria-invalid={Boolean(errors.benefits?.[i])}
                    {...form.register(`benefits.${i}`)}
                  />
                  {errors.benefits?.[i]?.message && (
                    <p className="mt-1 text-sm text-destructive">{errors.benefits[i].message}</p>
                  )}
                </div>
              ))}
            </fieldset>

            <Field
              label="Duration (optional)"
              htmlFor="sc-duration"
              error={errors.duration?.message}
              hint="Mostly for programmes, e.g. 6 visits · 12 weeks"
            >
              <Input id="sc-duration" {...form.register("duration")} />
            </Field>

            {/* Background photo: keep, replace or remove. */}
            <Field label="Background photo" error={imageError}>
              {currentImage && !image ? (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={currentImage} alt="Current background" className="h-24 w-18 rounded-lg border object-cover" />
                  <div className="flex flex-col gap-2">
                    <PhotoReplaceButton onPick={setImage} onError={setImageError} />
                    <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveImage(true)}>
                      <X /> Remove photo
                    </Button>
                  </div>
                </div>
              ) : (
                <PhotoInput
                  value={image}
                  onChange={(file) => {
                    setImage(file);
                    if (file) setRemoveImage(false);
                  }}
                  hint="Add a portrait photo"
                  onError={setImageError}
                />
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                Portrait photos work best. Use only photos you own, with the patient&apos;s written consent if they appear.
              </p>
            </Field>

            <label className="flex items-start gap-3 rounded-lg border p-3">
              <input type="checkbox" className="mt-0.5 size-4 accent-primary" {...form.register("published")} />
              <span>
                <span className="block text-sm font-medium">Show on the website</span>
                <span className="block text-xs text-muted-foreground">Untick to hide this card without deleting it.</span>
              </span>
            </label>
          </div>

          {/* Live preview, same visuals as the home page (closed state). */}
          <div className="md:sticky md:top-4 md:self-start">
            <p className="mb-2 text-sm font-medium">Preview</p>
            <div className="relative h-72 w-52 overflow-hidden rounded-3xl bg-neutral-800 text-white">
              <ShowcaseBackground icon={values.icon ?? "sparkles"} imageUrl={shownImage} index={0} eager />
              <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2 [&_span]:text-xs">
                <ShowcaseTagPill icon={values.icon ?? "sparkles"} tag={values.tag || "Label"} />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-4 [&_p]:text-base">
                {values.duration && <ShowcaseDuration text={values.duration} />}
                <ShowcaseHeadline line1={values.headline1 || "Headline line 1"} line2={values.headline2 ?? ""} />
              </div>
            </div>
          </div>
        </form>

        <SheetFooter className="sticky bottom-0 flex-row justify-end border-t bg-background">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="showcase-form" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            {card ? "Save changes" : "Add card"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor} className="mb-2">
        {label}
      </Label>
      {children}
      {error ? (
        <p className="mt-1.5 text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** "Replace photo" button that reuses PhotoInput's compression via a hidden picker. */
function PhotoReplaceButton({ onPick, onError }: { onPick: (file: File) => void; onError: (m?: string) => void }) {
  const [picking, setPicking] = useState(false);
  if (picking) {
    return (
      <PhotoInput
        value={undefined}
        onChange={(file) => {
          if (file) onPick(file);
          setPicking(false);
        }}
        hint="Choose new photo"
        onError={onError}
        className="w-48"
      />
    );
  }
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>
      Replace photo
    </Button>
  );
}

/** Object URL for a File, revoked automatically. */
function useObjectUrl(file: File | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!file) return setUrl(undefined);
    const u = URL.createObjectURL(file);
    // Creating the URL needs cleanup, so it belongs in an effect (see components/photo-input.tsx).
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}
