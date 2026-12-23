import { describe, expect, it } from "vitest";
import { shouldReload } from "../client/update";

describe("ny version mitt i spelet", () => {
  it("laddar om när servern är nyare, men bara en gång per version", () => {
    expect(shouldReload("a", "a", null)).toBe(false);
    expect(shouldReload("a", "b", null)).toBe(true);
    expect(shouldReload("a", "b", "b")).toBe(false);
    expect(shouldReload("a", "c", "b")).toBe(true);
  });
});
