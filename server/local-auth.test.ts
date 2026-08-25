import { describe, expect, it } from "vitest";
import { localAuthForTest } from "./localAuth";

describe("local administrator password protection", () => {
  it("hashes passwords with a random salt and verifies only the original password", async () => {
    const encoded = await localAuthForTest.hashPassword("UIT-Administrator-Password-2026");
    expect(encoded).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    await expect(localAuthForTest.verifyPassword("UIT-Administrator-Password-2026", encoded)).resolves.toBe(true);
    await expect(localAuthForTest.verifyPassword("wrong-password", encoded)).resolves.toBe(false);
  });
});
