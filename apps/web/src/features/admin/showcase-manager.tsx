"use client";

/**
 * Staff page for the home page "Signature treatments & programmes" cards:
 * add, edit, reorder, hide and delete. Changes go live on the website
 * right away (the API clears its KV cache on every change).
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, EyeOff, Loader2, Pencil, Plus, Trash2, Wand2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SHOWCASE_KINDS, type ShowcaseCard, type ShowcaseKind } from "@smile/shared";
import { ShowcaseBackground } from "@/components/showcase-visual";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { keys, useAdminShowcase } from "@/lib/queries";
import { SHOWCASE_KIND_LABELS, starterShowcaseInputs } from "@/lib/showcase";
import { cn } from "@/lib/utils";

// The editor (form, select, photo tools) only loads when staff open it.
const ShowcaseEditor = dynamic(() => import("./showcase-editor").then((m) => m.ShowcaseEditor));

/** `session` changes on every open, giving the editor a fresh form (see its `key`). */
type EditorState = { open: boolean; card: ShowcaseCard | null; session: number };

export function ShowcaseManager() {
  const qc = useQueryClient();
  const { data, isPending, isError } = useAdminShowcase();
  const [kind, setKind] = useState<ShowcaseKind>("specialty");
  const [editor, setEditor] = useState<EditorState>({ open: false, card: null, session: 0 });

  const groups = useMemo(() => {
    const out: Record<ShowcaseKind, ShowcaseCard[]> = { specialty: [], programme: [] };
    data?.forEach((c) => out[c.kind].push(c));
    return out;
  }, [data]);
  const cards = groups[kind];

  const refresh = () => qc.invalidateQueries({ queryKey: keys.showcase }); // admin list + public cards

  const openEditor = (card: ShowcaseCard | null) => setEditor((s) => ({ open: true, card, session: s.session + 1 }));

  // Move a card one step left/right. The list updates instantly; the server confirms.
  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.reorderShowcase(kind, ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: keys.adminShowcase });
      const previous = qc.getQueryData<ShowcaseCard[]>(keys.adminShowcase);
      qc.setQueryData<ShowcaseCard[]>(keys.adminShowcase, (list) =>
        list?.map((c) => (c.kind === kind ? { ...c, position: ids.indexOf(c.id) } : c)).sort(byOrder),
      );
      return { previous };
    },
    onError: (err, _ids, ctx) => {
      qc.setQueryData(keys.adminShowcase, ctx?.previous);
      toast.error(err.message);
    },
    onSettled: refresh,
  });

  const move = (index: number, step: -1 | 1) => {
    const ids = cards.map((c) => c.id);
    const target = index + step;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorder.mutate(ids);
  };

  const remove = useMutation({
    mutationFn: api.deleteShowcase,
    onSuccess: () => {
      toast.success("Card deleted");
      refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  // One-click start: create the clinic's ready-made cards, then staff edit them.
  const addStarters = useMutation({
    mutationFn: async () => {
      for (const input of starterShowcaseInputs()) await api.saveShowcase({ data: input });
    },
    onSuccess: () => toast.success("Starter cards added. Edit them to match your clinic."),
    onError: (err) => toast.error(err.message),
    onSettled: refresh,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Home page cards</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            The “Signature treatments & programmes” section of the website. Changes go live straight away.
          </p>
        </div>
        <Button onClick={() => openEditor(null)}>
          <Plus /> Add card
        </Button>
      </div>

      {/* Which row we're editing. Counts help spot an empty row. */}
      <div role="tablist" aria-label="Card type" className="inline-flex rounded-lg bg-muted p-1">
        {SHOWCASE_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              kind === k ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {SHOWCASE_KIND_LABELS[k]}
            {data && <span className="ml-1.5 text-muted-foreground">{groups[k].length}</span>}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-muted-foreground">Couldn&apos;t load the cards. Check the connection and reload.</p>
      ) : data.length === 0 ? (
        <EmptyState onAdd={() => openEditor(null)} onStarters={() => addStarters.mutate()} busy={addStarters.isPending} />
      ) : cards.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          No {SHOWCASE_KIND_LABELS[kind].toLowerCase()} yet. This row is hidden on the website until you add one.
        </p>
      ) : (
        <ol className="space-y-3">
          {cards.map((card, i) => (
            <li key={card.id} className="flex items-center gap-4 rounded-xl border bg-card p-3">
              {/* Thumbnail: the same background the website shows. */}
              <div className="relative h-20 w-15 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                <ShowcaseBackground icon={card.icon} imageUrl={card.imageUrl} index={i} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{card.tag}</span>
                  {!card.published && (
                    <Badge variant="secondary">
                      <EyeOff /> Hidden
                    </Badge>
                  )}
                  {!card.imageUrl && <Badge variant="outline">No photo</Badge>}
                  {card.duration && <span className="text-xs text-muted-foreground">{card.duration}</span>}
                </div>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {card.headline1} <em>{card.headline2}</em>
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${card.tag} up (earlier on the website)`}
                  disabled={i === 0 || reorder.isPending}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${card.tag} down (later on the website)`}
                  disabled={i === cards.length - 1 || reorder.isPending}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </Button>
                <Button variant="outline" size="sm" onClick={() => openEditor(card)}>
                  <Pencil /> <span className="max-sm:sr-only">Edit</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${card.tag}`}
                  disabled={remove.isPending && remove.variables === card.id}
                  onClick={() => {
                    if (window.confirm(`Delete the “${card.tag}” card? This can't be undone. To hide it instead, edit it and untick "Show on the website".`)) {
                      remove.mutate(card.id);
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* Not rendered (or downloaded) until the first open. */}
      {editor.session > 0 && (
        <ShowcaseEditor
          key={editor.session}
          open={editor.open}
          onOpenChange={(open) => setEditor((s) => ({ ...s, open }))}
          card={editor.card}
          defaultKind={kind}
        />
      )}
    </div>
  );
}

function EmptyState({ onAdd, onStarters, busy }: { onAdd: () => void; onStarters: () => void; busy: boolean }) {
  const count = starterShowcaseInputs().length;
  return (
    <div className="rounded-xl border border-dashed bg-card p-8 text-center">
      <h2 className="font-sans text-base font-semibold">No cards yet</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        The section is hidden on the website until there is at least one card. Start with {count} ready-made cards
        (text only) and add your photos, or build your own from scratch.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={onStarters} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Wand2 />} Add {count} starter cards
        </Button>
        <Button variant="outline" onClick={onAdd}>
          <Plus /> Add a card
        </Button>
      </div>
    </div>
  );
}

const byOrder = (a: ShowcaseCard, b: ShowcaseCard) => a.kind.localeCompare(b.kind) || a.position - b.position;
