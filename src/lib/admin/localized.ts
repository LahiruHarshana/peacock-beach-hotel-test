export type LocalizedPair = { en?: string; ru?: string };

export function translationComplete(pair: LocalizedPair): boolean {
  return Boolean(pair.en?.trim() && pair.ru?.trim());
}

export function translationLabel(pair: LocalizedPair): "Complete" | "Incomplete" {
  return translationComplete(pair) ? "Complete" : "Incomplete";
}