import { describe, expect, it } from "vitest";

import { glyphMarkup } from "./icons";

describe("glyphMarkup", () => {
  it("keeps attributes whose names hold digits, such as a line's ends", () => {
    expect(glyphMarkup("circle-alert")).toContain('<line x1="12" x2="12" y1="8" y2="12"');
  });
});
