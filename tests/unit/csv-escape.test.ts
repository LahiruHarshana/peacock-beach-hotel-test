import { describe, expect, it } from "vitest";
import { csvEscapeCell } from "@/lib/enquiries/csv";

describe("csvEscapeCell", () => {
  it("prefixes formula-like cells", () => {
    expect(csvEscapeCell("=1+1")).toMatch(/^'/);
    expect(csvEscapeCell("+cmd")).toMatch(/^'/);
  });

  it("quotes cells with commas", () => {
    expect(csvEscapeCell("a,b")).toBe('"a,b"');
  });
});