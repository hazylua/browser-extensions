import { expect, test } from "vitest";

import { pairingCode, requestSigningInput, thumbprintInput, toBase64Url } from "./rules";

test("toBase64Url has no padding and uses the URL alphabet", () => {
  expect(toBase64Url(new Uint8Array([0xfb, 0xff, 0xfe]))).toBe("-__-");
  expect(toBase64Url(new Uint8Array([1]))).toBe("AQ");
});

test("thumbprintInput sorts the required members (RFC 7638)", () => {
  expect(thumbprintInput({ kty: "EC", crv: "P-256", x: "X", y: "Y" })).toBe(
    '{"crv":"P-256","kty":"EC","x":"X","y":"Y"}',
  );
});

test("pairingCode is the first 60 bits in Crockford base32", () => {
  // 0x00 0x44 0x32 0x14 0xC7 0x42 0x54 0xB6 ... -> 00000 00001 00010 00011 ...
  const bytes = new Uint8Array([0x00, 0x44, 0x32, 0x14, 0xc7, 0x42, 0x54, 0xb6, 0x35, 0xcf, 0, 0]);
  expect(pairingCode(bytes)).toBe("0123-4567-89AB");
  expect(pairingCode(new Uint8Array(32).fill(255))).toBe("ZZZZ-ZZZZ-ZZZZ");
});

test("requestSigningInput joins the parts on newlines", () => {
  expect(
    requestSigningInput({ method: "post", path: "/x/api/v1/visits", timestamp: 5, bodyHash: "h" }),
  ).toBe("myhistory-v1\nPOST\n/x/api/v1/visits\n5\nh");
});
