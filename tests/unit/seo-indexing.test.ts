import { afterEach, describe, expect, it } from "vitest";
import { isPublicIndexingEnabled } from "@/lib/seo/indexing";
import { resolvePublicPageRobots } from "@/lib/seo/metadata";

const original = process.env.PEACOCK_PUBLIC_INDEXING;

afterEach(() => {
  if (original === undefined) {
    delete process.env.PEACOCK_PUBLIC_INDEXING;
  } else {
    process.env.PEACOCK_PUBLIC_INDEXING = original;
  }
});

describe("public indexing policy", () => {
  it("is disabled unless env flag is set", () => {
    delete process.env.PEACOCK_PUBLIC_INDEXING;
    expect(isPublicIndexingEnabled()).toBe(false);
    process.env.PEACOCK_PUBLIC_INDEXING = "1";
    expect(isPublicIndexingEnabled()).toBe(true);
  });

  it("forces noindex when indexing is off or page opts out", () => {
    delete process.env.PEACOCK_PUBLIC_INDEXING;
    expect(resolvePublicPageRobots()).toEqual({ index: false, follow: false });
    expect(resolvePublicPageRobots(true)).toEqual({ index: false, follow: false });
    process.env.PEACOCK_PUBLIC_INDEXING = "1";
    expect(resolvePublicPageRobots()).toEqual({ index: true, follow: true });
    expect(resolvePublicPageRobots(true)).toEqual({ index: false, follow: false });
  });
});