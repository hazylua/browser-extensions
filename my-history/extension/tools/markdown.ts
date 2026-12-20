import { readFile } from "node:fs/promises";

import { marked, type Token, type Tokens } from "marked";
import type { WxtViteConfig } from "wxt";

import type { Block, Inline } from "../src/shared/markdown";

// vite is WXT's dependency, not this package's, so its Plugin type comes through WXT.
type Plugin = Extract<NonNullable<WxtViteConfig["plugins"]>[number], { name: string }>;

/**
 * Lets a page import a Markdown file as a plain tree of blocks (src/shared/markdown.ts), parsed
 * at build time. The page then builds DOM from it, so no HTML string reaches the extension.
 * Throws on Markdown the tree has no shape for, so a new construct fails the build instead of
 * vanishing from the page.
 */
export function markdown(): Plugin {
  return {
    name: "my-history-markdown",
    async load(id: string) {
      if (!id.endsWith(".md")) {
        return null;
      }
      this.addWatchFile(id);
      const blocks = toBlocks(marked.lexer(await readFile(id, "utf8")));
      return `export default ${JSON.stringify(blocks)};`;
    },
  };
}

export function toBlocks(tokens: readonly Token[]): Block[] {
  return tokens.flatMap((token): Block[] => {
    switch (token.type) {
      case "space":
        return [];
      case "heading": {
        const { depth, tokens: children, text } = token as Tokens.Heading;
        return [{ t: "heading", level: depth, id: slug(text), c: toInlines(children) }];
      }
      case "paragraph":
        return [{ t: "paragraph", c: toInlines((token as Tokens.Paragraph).tokens) }];
      // A tight list item holds its text as a block-level text token.
      case "text":
        return [{ t: "paragraph", c: toInlines((token as Tokens.Text).tokens ?? [token]) }];
      case "list": {
        const list = token as Tokens.List;
        return [
          {
            t: "list",
            ordered: list.ordered,
            items: list.items.map((item) => toBlocks(item.tokens)),
          },
        ];
      }
      case "table": {
        const table = token as Tokens.Table;
        return [
          {
            t: "table",
            head: table.header.map((cell) => toInlines(cell.tokens)),
            rows: table.rows.map((row) => row.map((cell) => toInlines(cell.tokens))),
          },
        ];
      }
      case "code":
        return [{ t: "code", v: (token as Tokens.Code).text }];
      default:
        throw new Error(`Markdown block "${token.type}" has no shape in src/shared/markdown.ts`);
    }
  });
}

function toInlines(tokens: readonly Token[]): Inline[] {
  return tokens.map((token): Inline => {
    switch (token.type) {
      case "text":
      case "escape": {
        const text = token as Tokens.Text;
        return text.tokens ? { t: "span", c: toInlines(text.tokens) } : { t: "text", v: text.text };
      }
      case "strong":
        return { t: "strong", c: toInlines((token as Tokens.Strong).tokens) };
      case "em":
        return { t: "em", c: toInlines((token as Tokens.Em).tokens) };
      case "codespan":
        return { t: "code", v: (token as Tokens.Codespan).text };
      case "link": {
        const link = token as Tokens.Link;
        return { t: "link", href: link.href, c: toInlines(link.tokens) };
      }
      default:
        throw new Error(`Markdown inline "${token.type}" has no shape in src/shared/markdown.ts`);
    }
  });
}

/** GitHub's heading anchors: lower case, punctuation dropped, spaces to dashes. */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}
