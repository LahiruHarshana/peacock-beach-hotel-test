import { describe, expect, it } from "vitest";
import { escapeRegexLiteral } from "@/lib/admin/list-params";

describe("escapeRegexLiteral", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeRegexLiteral("a+b")).toBe("a\\+b");
    expect(escapeRegexLiteral("(suite)")).toBe("\\(suite\\)");
  });
});