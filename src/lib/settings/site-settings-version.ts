/** Default revision when legacy documents omit `version`. */
export function normalizeSiteSettingsVersion(raw: unknown): number {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1) return raw;
  return 1;
}

/** MongoDB filter for optimistic concurrency on the singleton settings document. */
export function siteSettingsVersionFilter(expectedVersion: number): Record<string, unknown> {
  if (expectedVersion === 1) {
    return {
      _id: "main",
      $or: [{ version: 1 }, { version: { $exists: false } }],
    };
  }
  return { _id: "main", version: expectedVersion };
}