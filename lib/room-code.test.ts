import { describe, expect, it } from "vitest";
import { ROOM_CODE_ALPHABET } from "./config";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "./room-code";

describe("room codes", () => {
  it("generates 4 letters from the safe alphabet", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(4);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it("never uses ambiguous characters", () => {
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[OI01]/);
  });

  it("covers both ends of the alphabet", () => {
    expect(generateRoomCode(() => 0)).toBe("AAAA");
    expect(generateRoomCode(() => 0.9999)).toBe("ZZZZ");
  });

  it("normalizes user input", () => {
    expect(normalizeRoomCode(" ab-cd ")).toBe("ABCD");
    expect(normalizeRoomCode("abcdefg")).toBe("ABCD");
  });

  it("rejects bad codes", () => {
    expect(isValidRoomCode("ABC")).toBe(false);
    expect(isValidRoomCode("ABCO")).toBe(false);
    expect(isValidRoomCode("AB1D")).toBe(false);
    expect(isValidRoomCode("abcd")).toBe(false);
  });
});
