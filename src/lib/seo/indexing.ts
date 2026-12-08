/** Owner-controlled flag; public pages are noindex unless this is set. */
export function isPublicIndexingEnabled(): boolean {
  return process.env.PEACOCK_PUBLIC_INDEXING === "1";
}