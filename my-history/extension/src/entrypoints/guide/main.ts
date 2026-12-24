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
import { el, section } from "../../shared/self";
import { message, mountPage } from "../../ui";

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

mountPage({
  title: page.title,
  description: el(
    "span",
    {},
    ...guideParts.lead.flatMap((block) => (block.t === "paragraph" ? renderInlines(block.c) : [])),
  ),
  content: [
    ...guideParts.sections.map(({ heading, blocks }) =>
      section(
        { title: plainText(heading.c), id: heading.id },
        el("div", { class: "prose" }, ...renderBlocks(blocks, labels)),
      ),
    ),
    section(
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
