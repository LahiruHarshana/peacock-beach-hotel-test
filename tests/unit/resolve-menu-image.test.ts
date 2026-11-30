import { describe, expect, it } from "vitest";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";

describe("resolveMenuImage", () => {
  it("uses stored path when set", () => {
    expect(resolveMenuImage("/foods/food2.webp", 0)).toBe("/foods/food2.webp");
  });

  it("falls back by sort order when image empty", () => {
    const a = resolveMenuImage(null, 0);
    const b = resolveMenuImage(null, 1);
    expect(a).toMatch(/^\/foods\//);
    expect(a).not.toBe(b);
  });
});