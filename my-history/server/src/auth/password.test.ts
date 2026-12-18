import { describe, expect, test } from "vitest";

import { hashPassword, isPasswordHash, verifyPassword } from "./password";

describe("password hashes", () => {
  test("verify the password they were made from, and nothing else", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(isPasswordHash(hash)).toBe(true);
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("correct horse battery stapler", hash)).toBe(false);
  });

  test("are salted, so the same password hashes differently each time", async () => {
    const [first, second] = await Promise.all([
      hashPassword("correct horse battery staple"),
      hashPassword("correct horse battery staple"),
    ]);

    expect(first).not.toBe(second);
  });

  test("treat Unicode compositions of the same text as the same password", async () => {
    // "ã" and "é" as single code points, or as a letter plus a combining accent.
    const composed = "café com pão de queijo".normalize("NFC");
    const decomposed = composed.normalize("NFD");
    expect(decomposed).not.toBe(composed);

    const hash = await hashPassword(composed);

    expect(await verifyPassword(decomposed, hash)).toBe(true);
  });

  test("accept an equivalent cost written with other parameters", async () => {
    // OWASP lists N = 2^16, r = 8, p = 2 alongside the default; it is exactly Workers' cap.
    expect(
      isPasswordHash(
        "scrypt:16:8:2:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      ),
    ).toBe(true);
  });

  test.each([
    ["not a hash", "hunter2"],
    ["another algorithm", "$2b$12$abcdefghijklmnopqrstuv"],
    [
      "the PBKDF2 format used before, which Workers cap below a safe cost",
      "pbkdf2-sha256:600000:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
    [
      "a cost too low to be safe",
      "scrypt:14:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
    [
      "more N * r * p than Workers compute",
      "scrypt:16:8:3:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
    [
      "more memory than a Worker has",
      "scrypt:20:1:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ],
    ["a short salt", "scrypt:15:8:3:AAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"],
  ])("reject %s, and never verify against it", async (_, hash) => {
    expect(isPasswordHash(hash)).toBe(false);
    expect(await verifyPassword("hunter2", hash)).toBe(false);
  });
});
