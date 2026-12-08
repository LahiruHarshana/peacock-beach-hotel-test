import { isPlaceholderCopy } from "@/lib/content/public-copy";

const MAX_META_DESCRIPTION_LENGTH = 160;

/** Approved visitor copy clipped for meta description tags. */
export function metaDescriptionFromText(value: string | null | undefined): string | undefined {
  const text = value?.trim();
  if (!text || isPlaceholderCopy(text)) return undefined;
  if (text.length <= MAX_META_DESCRIPTION_LENGTH) return text;
  const slice = text.slice(0, MAX_META_DESCRIPTION_LENGTH);
  const lastSpace = slice.lastIndexOf(" ");
  const trimmed =
    lastSpace > 60 ? slice.slice(0, lastSpace).trimEnd() : slice.trimEnd();
  return `${trimmed}…`;
}