import { readFile } from "node:fs/promises";

import { marked, type Token, type Tokens } from "marked";
import Prism from "prismjs";
// Prism adds a language by registering it on the shared Prism object when its file loads.
// oxlint-disable-next-line import/no-unassigned-import
import "prismjs/components/prism-json.js";
import type { WxtViteConfig } from "wxt";

import type { Block, CodeSpan, Inline } from "../src/shared/markdown";

type Plugin = Extract<NonNullable<WxtViteConfig["plugins"]>[number], { name: string }>;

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
      case "code": {
        const { text, lang } = token as Tokens.Code;
        return [{ t: "code", v: text, spans: highlight(text, lang) }];
      }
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

export function highlight(code: string, lang: string | undefined): CodeSpan[] {
  const grammar = lang === undefined ? undefined : Prism.languages[lang];
  if (grammar === undefined) {
    return [{ k: null, v: code }];
  }
  const spans: CodeSpan[] = [];
  for (const token of Prism.tokenize(code, grammar)) {
    const kind =
      typeof token === "string" ? null : typeof token.alias === "string" ? token.alias : token.type;
    const text = typeof token === "string" ? token : textOf(token.content);
    const last = spans.at(-1);
    if (last !== undefined && last.k === kind) {
      last.v += text;
    } else {
      spans.push({ k: kind, v: text });
    }
  }
  return spans;
}

function textOf(content: Prism.TokenStream): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content.map(textOf).join("");
  }
  return textOf(content.content);
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}
