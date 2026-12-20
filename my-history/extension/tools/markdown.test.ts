import { readFile } from "node:fs/promises";

import { marked } from "marked";
import { describe, expect, test } from "vitest";

import { highlight, slug, toBlocks } from "./markdown";

describe("toBlocks", () => {
  test.each(["backend-guide.md", "sync.md"])(
    "gives %s a shape for every construct",
    async (file) => {
      const source = await readFile(new URL(`../../api/${file}`, import.meta.url), "utf8");
      expect(() => toBlocks(marked.lexer(source))).not.toThrow();
    },
  );

  test("keeps tight list items as one paragraph each", () => {
    expect(toBlocks(marked.lexer("- a `b`\n- c"))).toEqual([
      {
        t: "list",
        ordered: false,
        items: [
          [
            {
              t: "paragraph",
              c: [
                { t: "text", v: "a " },
                { t: "code", v: "b" },
              ],
            },
          ],
          [{ t: "paragraph", c: [{ t: "text", v: "c" }] }],
        ],
      },
    ]);
  });

  test("refuses a construct it can't draw", () => {
    expect(() => toBlocks(marked.lexer("> quoted"))).toThrow(/blockquote/);
  });

  test("links every guide anchor to a heading", async () => {
    const guide = await readFile(new URL("../../api/backend-guide.md", import.meta.url), "utf8");
    const sync = await readFile(new URL("../../api/sync.md", import.meta.url), "utf8");
    const ids = [...`${guide}\n${sync}`.matchAll(/^#+ (.+)$/gm)].map((match) =>
      slug(match[1] ?? ""),
    );
    const anchors = [...guide.matchAll(/\]\(#([^)]+)\)/g)].map((match) => match[1]);
    expect(anchors.length).toBeGreaterThan(0);
    for (const anchor of anchors) {
      expect(ids).toContain(anchor);
    }
  });
});

test("slug matches GitHub's anchors", () => {
  expect(slug("Sync API, version 1")).toBe("sync-api-version-1");
  expect(slug("`GET /api/v1` (discovery)")).toBe("get-apiv1-discovery");
});

describe("highlight", () => {
  test("names each token by its kind and keeps every character", () => {
    const code = 'const a = "x"; // note';
    const spans = highlight(code, "js");
    expect(spans.map((span) => span.v).join("")).toBe(code);
    expect(spans).toContainEqual({ k: "keyword", v: "const" });
    expect(spans).toContainEqual({ k: "string", v: '"x"' });
    expect(spans).toContainEqual({ k: "comment", v: "// note" });
  });

  test("reads JSON's null as a keyword", () => {
    expect(highlight('{"a": null}', "json")).toContainEqual({ k: "keyword", v: "null" });
  });

  test("leaves a language it doesn't know plain", () => {
    expect(highlight("myhistory-v1\nPOST", undefined)).toEqual([
      { k: null, v: "myhistory-v1\nPOST" },
    ]);
  });
});
