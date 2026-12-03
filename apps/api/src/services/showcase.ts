/**
 * Home page showcase cards: database access in one place so routes stay thin.
 * Text lives in Postgres (showcase_items); background photos live in R2.
 */
import type { ShowcaseCard, ShowcaseData, ShowcaseIcon, ShowcaseKind } from "@smile/shared";
import type { Sql } from "../env";
import { notFound } from "../lib/errors";
import { iso } from "../lib/db";

type Row = Record<string, unknown>;

const COLUMNS = "id, kind, tag, icon, headline1, headline2, summary, benefits, duration, image_key, position, published, updated_at";

/** Public URL of a card photo. Keys are random UUIDs, so the URL never needs cache-busting. */
export const showcaseImageUrl = (key: string) => `/api/media/showcase/${key.split("/").pop()}`;

export function toShowcaseCard(r: Row): ShowcaseCard {
  return {
    id: String(r.id),
    kind: r.kind as ShowcaseKind,
    tag: String(r.tag),
    icon: r.icon as ShowcaseIcon,
    headline1: String(r.headline1),
    headline2: String(r.headline2 ?? ""),
    summary: String(r.summary),
    benefits: Array.isArray(r.benefits) ? r.benefits.map(String) : [],
    duration: String(r.duration ?? ""),
    imageUrl: r.image_key ? showcaseImageUrl(String(r.image_key)) : null,
    position: Number(r.position),
    published: Boolean(r.published),
    updatedAt: iso(r.updated_at)!,
  };
}

/** Cards in display order. Pass `publishedOnly` for the public website. */
export async function listShowcase(sql: Sql, publishedOnly: boolean): Promise<ShowcaseCard[]> {
  const rows = publishedOnly
    ? await sql.query(`SELECT ${COLUMNS} FROM showcase_items WHERE published ORDER BY kind, position, created_at`)
    : await sql.query(`SELECT ${COLUMNS} FROM showcase_items ORDER BY kind, position, created_at`);
  return rows.map(toShowcaseCard);
}

export async function getShowcaseRow(sql: Sql, id: string): Promise<Row> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Card");
  const rows = await sql`SELECT image_key FROM showcase_items WHERE id = ${id}`;
  if (!rows[0]) throw notFound("Card");
  return rows[0];
}

/** New cards go to the end (right) of their row. */
export async function createShowcase(sql: Sql, data: ShowcaseData, imageKey: string | null): Promise<ShowcaseCard> {
  const rows = await sql`
    INSERT INTO showcase_items (kind, tag, icon, headline1, headline2, summary, benefits, duration, image_key, published, position)
    VALUES (
      ${data.kind}, ${data.tag}, ${data.icon}, ${data.headline1}, ${data.headline2}, ${data.summary},
      ${data.benefits}, ${data.duration}, ${imageKey}, ${data.published},
      (SELECT COALESCE(MAX(position), -1) + 1 FROM showcase_items WHERE kind = ${data.kind})
    )
    RETURNING *`;
  return toShowcaseCard(rows[0]!);
}

/**
 * Update a card's text. `imageKey`: a new key, `null` to remove the photo,
 * or `undefined` to keep the current one.
 */
export async function updateShowcase(
  sql: Sql,
  id: string,
  data: ShowcaseData,
  imageKey: string | null | undefined,
): Promise<ShowcaseCard> {
  const keepImage = imageKey === undefined;
  const rows = await sql`
    UPDATE showcase_items SET
      kind = ${data.kind}, tag = ${data.tag}, icon = ${data.icon},
      headline1 = ${data.headline1}, headline2 = ${data.headline2}, summary = ${data.summary},
      benefits = ${data.benefits}, duration = ${data.duration}, published = ${data.published},
      image_key = CASE WHEN ${keepImage} THEN image_key ELSE ${imageKey ?? null} END,
      updated_at = now()
    WHERE id = ${id}
    RETURNING *`;
  if (!rows[0]) throw notFound("Card");
  return toShowcaseCard(rows[0]);
}

export async function deleteShowcase(sql: Sql, id: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Card");
  const rows = await sql`DELETE FROM showcase_items WHERE id = ${id} RETURNING image_key`;
  if (!rows[0]) throw notFound("Card");
  return rows[0].image_key ? String(rows[0].image_key) : null;
}

/** Save a new left-to-right order for one row, in a single statement. */
export async function reorderShowcase(sql: Sql, kind: ShowcaseKind, ids: string[]): Promise<void> {
  await sql`
    UPDATE showcase_items AS s SET position = v.pos, updated_at = now()
    FROM unnest(${ids}::uuid[]) WITH ORDINALITY AS v(id, pos)
    WHERE s.id = v.id AND s.kind = ${kind}`;
}
