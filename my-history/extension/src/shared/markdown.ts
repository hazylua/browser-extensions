import { button, el, icon, link, type Child } from "./self";

/**
 * Markdown as a plain tree, which tools/markdown.ts makes at build time from an imported .md
 * file. Only the constructs the guides use have a shape here.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "span" | "strong" | "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] };

/** A stretch of code and the kind of token it is (keyword, string…), or null for plain text. */
export type CodeSpan = { k: string | null; v: string };

export type Block =
  | { t: "heading"; level: number; id: string; c: Inline[] }
  | { t: "paragraph"; c: Inline[] }
  | { t: "list"; ordered: boolean; items: Block[][] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] }
  | { t: "code"; v: string; spans: CodeSpan[] };

/** A document's sections: the blocks under each heading of `level`, and what comes before. */
export function sections(blocks: readonly Block[], level: number) {
  const lead: Block[] = [];
  const found: { heading: Extract<Block, { t: "heading" }>; blocks: Block[] }[] = [];
  for (const block of blocks) {
    if (block.t === "heading" && block.level === level) {
      found.push({ heading: block, blocks: [] });
    } else {
      (found.at(-1)?.blocks ?? lead).push(block);
    }
  }
  return { lead, sections: found };
}

/** The plain text of inline content, for titles. */
export function plainText(inlines: readonly Inline[]): string {
  return inlines.map((inline) => ("v" in inline ? inline.v : plainText(inline.c))).join("");
}

/** The words of a code block's copy button, before and after a copy. */
export type CopyLabels = { copy: string; copied: string };

export function renderBlocks(blocks: readonly Block[], labels: CopyLabels): Node[] {
  return blocks.map((block) => renderBlock(block, labels));
}

function renderBlock(block: Block, labels: CopyLabels): Node {
  switch (block.t) {
    case "heading":
      return el(
        `h${Math.min(block.level + 1, 6)}` as "h3",
        { id: block.id },
        ...renderInlines(block.c),
      );
    case "paragraph":
      return el("p", {}, ...renderInlines(block.c));
    case "list":
      return el(
        block.ordered ? "ol" : "ul",
        {},
        ...block.items.map((item) =>
          // A tight item is one paragraph: put its text straight in the li.
          el(
            "li",
            {},
            ...(item.length === 1 && item[0]?.t === "paragraph"
              ? renderInlines(item[0].c)
              : renderBlocks(item, labels)),
          ),
        ),
      );
    case "table":
      return el(
        "div",
        { class: "prose-table" },
        el(
          "table",
          {},
          el(
            "thead",
            {},
            el("tr", {}, ...block.head.map((cell) => el("th", {}, ...renderInlines(cell)))),
          ),
          el(
            "tbody",
            {},
            ...block.rows.map((row) =>
              el("tr", {}, ...row.map((cell) => el("td", {}, ...renderInlines(cell)))),
            ),
          ),
        ),
      );
    case "code":
      return el(
        "div",
        { class: "prose-code" },
        el(
          "pre",
          { tabindex: 0 },
          el(
            "code",
            {},
            ...block.spans.map((span) =>
              span.k === null ? span.v : el("span", { "data-token": span.k }, span.v),
            ),
          ),
        ),
        copyButton(block.v, labels),
      );
  }
}

/** An icon button that copies `text`, then shows a check and says "copied" for two seconds. */
function copyButton(text: string, labels: CopyLabels): HTMLButtonElement {
  const copy = button(labels.copy, {
    variant: "icon",
    size: "sm",
    icon: "copy",
    class: "prose-copy",
  });
  let reset: ReturnType<typeof setTimeout> | undefined;
  const show = (copied: boolean) => {
    copy
      .querySelector('[data-part="icon"]')
      ?.replaceWith(icon("button", "icon", copied ? "check" : "copy"));
    const label = copy.querySelector('[data-part="label"]');
    if (label !== null) {
      label.textContent = copied ? labels.copied : labels.copy;
    }
  };
  copy.addEventListener("click", () => {
    void navigator.clipboard.writeText(text).then(() => {
      show(true);
      clearTimeout(reset);
      reset = setTimeout(() => show(false), 2000);
    });
  });
  return copy;
}

export function renderInlines(inlines: readonly Inline[]): Child[] {
  return inlines.map((inline): Child => {
    switch (inline.t) {
      case "text":
        return inline.v;
      case "code":
        return el("code", {}, inline.v);
      case "span":
        return el("span", {}, ...renderInlines(inline.c));
      case "strong":
        return el("strong", {}, ...renderInlines(inline.c));
      case "em":
        return el("em", {}, ...renderInlines(inline.c));
      case "link":
        // A path into the repository means nothing inside the extension: keep only its words.
        return /^(https?:|#)/.test(inline.href)
          ? link(el("span", {}, ...renderInlines(inline.c)), inline.href)
          : el("span", {}, ...renderInlines(inline.c));
    }
  });
}
