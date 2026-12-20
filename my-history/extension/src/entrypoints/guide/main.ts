import "../../shared/self.css";

import guide from "../../../../api/backend-guide.md";
import reference from "../../../../api/sync.md";
import {
  plainText,
  renderBlocks,
  renderInlines,
  sections,
  type Block,
} from "../../shared/markdown";
import { el, panel } from "../../shared/self";
import { message, mountPage } from "../../ui";

/** The text of a document's first heading, and the blocks after it. */
function titled(blocks: readonly Block[]): { title: string; id: string; rest: Block[] } {
  const [first, ...rest] = blocks;
  if (first?.t !== "heading") {
    throw new Error("A guide starts with its title");
  }
  return { title: plainText(first.c), id: first.id, rest };
}

const labels = { copy: message("copyButton"), copied: message("copiedButton") };
const page = titled(guide);
const guideParts = sections(page.rest, 2);
const api = titled(reference);
const apiParts = sections(api.rest, 2);

// The guide's sections are panels; the API reference is one more panel holding all of it.
mountPage({
  title: page.title,
  // The lead paragraph is the page's description.
  description: el(
    "span",
    {},
    ...guideParts.lead.flatMap((block) => (block.t === "paragraph" ? renderInlines(block.c) : [])),
  ),
  content: [
    ...guideParts.sections.map(({ heading, blocks }) =>
      panel(
        { title: plainText(heading.c), id: heading.id },
        el("div", { class: "prose" }, ...renderBlocks(blocks, labels)),
      ),
    ),
    panel(
      { title: api.title, id: api.id },
      el(
        "div",
        { class: "prose" },
        ...renderBlocks(
          [
            ...apiParts.lead,
            ...apiParts.sections.flatMap(({ heading, blocks }) => [heading, ...blocks]),
          ],
          labels,
        ),
      ),
    ),
  ],
});
