import { describe, expect, it } from "vitest";
import { BLIND_75 } from "./problems";

describe("BLIND_75 catalog", () => {
  it("has 75 problems with unique ids", () => {
    const ids = BLIND_75.map((p) => p.id);
    expect(ids).toHaveLength(75);
    expect(new Set(ids).size).toBe(75);
  });

  it("starts with Contains Duplicate", () => {
    expect(BLIND_75[0]?.id).toBe("contains-duplicate");
    expect(BLIND_75[0]?.title).toBe("Contains Duplicate");
  });
});
