import { composeWordmark } from "../../../vendor/self-web/wordmark.js";
import toolIconFile from "../../../icon.svg?raw";
import { GLYPHS, type Glyph } from "./icons";

export type Child = Node | string | null | undefined | false;
type Attributes = Record<string, string | number | boolean | undefined>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === true) {
      element.setAttribute(name, "");
    } else if (value !== false && value !== undefined) {
      element.setAttribute(name, String(value));
    }
  }
  element.append(...children.filter((child): child is Node | string => !!child));
  return element;
}

export function part(scope: string, name: string, more: Attributes = {}): Attributes {
  return { "data-scope": scope, "data-part": name, ...more };
}

const SVG = "http://www.w3.org/2000/svg";

export function icon(scope: string, name: string, glyph: Glyph): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("data-scope", scope);
  svg.setAttribute("data-part", name);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const [tag, attributes] of GLYPHS[glyph]) {
    const shape = document.createElementNS(SVG, tag);
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", "currentColor");
    for (const [key, value] of Object.entries(attributes)) {
      shape.setAttribute(key, String(value));
    }
    shape.setAttribute("stroke-linecap", "round");
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("vector-effect", "non-scaling-stroke");
    shape.setAttribute("style", "stroke-width: var(--size-icon-stroke)");
    svg.append(shape);
  }
  return svg;
}

function wordmarkImage(address: string): SVGSVGElement {
  const { viewBox, shapes } = composeWordmark(address);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("data-scope", "wordmark");
  svg.setAttribute("data-part", "mark");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  for (const shape of shapes) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("data-scope", "wordmark");
    path.setAttribute("data-part", shape.part);
    path.setAttribute("fill", "currentColor");
    path.setAttribute("d", shape.d);
    svg.append(path);
  }
  return svg;
}

export function wordmark(
  href: string,
  name: string,
  options: { size?: "title" | "sidebar"; held?: string; label?: string } = {},
) {
  return el(
    "a",
    part("wordmark", "container", {
      "data-size": options.size ?? "title",
      "data-held": options.held,
      href,
      "aria-label": options.label,
    }),
    wordmarkImage(`://${name}`),
    el("span", part("wordmark", "name", { dir: "ltr" }), `://${name}`),
  );
}

export function toolIcon() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("data-scope", "tool-icon");
  svg.setAttribute("data-part", "mark");
  svg.setAttribute("viewBox", "1 1 46 46");
  svg.setAttribute("aria-hidden", "true");
  const parts = ["ground", "figure"];
  for (const [, d = ""] of toolIconFile.matchAll(/ d="([^"]+)"/g)) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("data-scope", "tool-icon");
    path.setAttribute("data-part", parts.shift() ?? "");
    path.setAttribute("fill", "currentColor");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return el("div", part("tool-icon", "container", { "aria-hidden": "true" }), svg);
}

export type ButtonOptions = {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "link" | "icon";
  size?: "md" | "sm";
  held?: string;
  icon?: Glyph;
  type?: "button" | "submit";
} & Attributes;

export function button(label: string, options: ButtonOptions = {}): HTMLButtonElement {
  const { variant, size, held, icon: glyph, type = "button", ...rest } = options;
  return el(
    "button",
    part("button", "container", {
      "data-variant": variant,
      "data-size": size,
      "data-held": held,
      type,
      ...rest,
    }),
    glyph === undefined ? null : icon("button", "icon", glyph),
    el("span", part("button", "label"), label),
  );
}

export function navItem(label: string, href: string, glyph: Glyph, current: boolean) {
  return el(
    "a",
    part("nav-item", "container", { href, "aria-current": current ? "page" : undefined }),
    el(
      "span",
      part("nav-item", "lead"),
      icon("nav-item", "icon", glyph),
      el("span", part("nav-item", "name"), label),
    ),
  );
}

export function tabBarItem(
  label: string,
  glyph: Glyph,
  target: { href: string; current: boolean } | { opens: string },
) {
  const attributes =
    "href" in target
      ? { href: target.href, "aria-current": target.current ? "page" : undefined }
      : { type: "button", popovertarget: target.opens };
  return el(
    "href" in target ? "a" : "button",
    part("tab-bar-item", "container", attributes),
    icon("tab-bar-item", "icon", glyph),
    el("span", part("tab-bar-item", "label"), label),
  );
}

export function section(
  options: { title: string; id: string; description?: string; body?: "flush"; actions?: Child },
  ...children: Child[]
) {
  return el(
    "section",
    part("section", "container", { "data-body": options.body, "aria-labelledby": options.id }),
    el(
      "div",
      part("section", "head"),
      el(
        "div",
        part("section", "heading"),
        el("h2", part("section", "title", { id: options.id }), options.title),
        options.description === undefined
          ? null
          : el("p", part("section", "description"), options.description),
      ),
      options.actions ? el("div", part("section", "actions"), options.actions) : null,
    ),
    el("div", part("section", "body"), el("div", part("section", "content"), ...children)),
  );
}

export function pageLead(attributes: Attributes, ...children: Child[]) {
  return el(
    "div",
    part("page", "lead", attributes),
    el("div", part("page", "lead-content"), ...children),
  );
}

export function link(label: Child, href: string, newTab = false) {
  const external = /^https?:/.test(href);
  return el(
    "a",
    part("link", "container", {
      href,
      target: external || newTab ? "_blank" : undefined,
      rel: external || newTab ? "noopener noreferrer" : undefined,
    }),
    el("span", part("link", "label"), label),
    external ? icon("link", "icon", "external-link") : null,
  );
}

export function field(
  options: { for: string; label: string; description?: Child; descriptionId?: string },
  control: Node,
) {
  const error = el("span", part("field", "error", { id: `${options.for}-error` }));
  const container = el(
    "div",
    part("field", "container"),
    el(
      "div",
      part("field", "head"),
      el("label", part("field", "label", { for: options.for }), options.label),
      options.description === undefined
        ? null
        : el(
            "span",
            part("field", "description", { id: options.descriptionId }),
            options.description,
          ),
    ),
    control,
    el("div", part("field", "errorline", { hidden: true }), error),
  );
  return container;
}

export function setFieldError(container: HTMLElement, message: string | undefined): void {
  const line = container.querySelector<HTMLElement>('[data-part="errorline"]');
  const error = container.querySelector<HTMLElement>('[data-part="error"]');
  const input = container.querySelector<HTMLInputElement>("input");
  if (line === null || error === null) {
    return;
  }
  line.hidden = message === undefined;
  error.textContent = message ?? "";
  if (message === undefined) {
    container.removeAttribute("data-failing");
    input?.removeAttribute("aria-invalid");
  } else {
    container.setAttribute("data-failing", "failed");
    input?.setAttribute("aria-invalid", "true");
  }
}

export function textInput(
  attributes: Attributes,
  options: { kind?: "search"; content?: "technical"; held?: string } = {},
) {
  const input = el("input", part("text-control", "value", attributes));
  const container = el(
    "div",
    part("text-control", "container", {
      "data-kind": options.kind,
      "data-content": options.content,
      "data-held": options.held ?? "field.control",
    }),
    options.kind === "search" ? icon("text-control", "icon", "search") : null,
    input,
  );
  return { container, input };
}

export function checkbox(label: string, attributes: Attributes) {
  const input = el("input", {
    type: "checkbox",
    "data-scope": "checkbox",
    "data-native": true,
    ...attributes,
  });
  const container = el(
    "label",
    part("checkbox", "container"),
    el("span", part("checkbox", "box"), input, icon("checkbox", "mark", "square-filled")),
    el("span", part("checkbox", "label"), label),
  );
  return { container, input };
}

const NOTICE_GLYPH = {
  neutral: "info",
  success: "circle-check",
  warning: "triangle-alert",
  danger: "circle-alert",
} as const satisfies Record<string, Glyph>;

export type Tone = keyof typeof NOTICE_GLYPH;

export function notice(tone: Tone, message: string, title?: string) {
  return el(
    "div",
    part("notice", "container", {
      "data-tone": tone,
      role: tone === "danger" ? "alert" : "status",
    }),
    icon("notice", "icon", NOTICE_GLYPH[tone]),
    el(
      "div",
      part("notice", "body"),
      title === undefined
        ? null
        : el("div", part("notice", "head"), el("span", part("notice", "title"), title)),
      el("span", part("notice", "message"), message),
    ),
  );
}

export function noticeSlot(id?: string) {
  const slot = el("div", { class: "notice-slot", id });
  return {
    element: slot,
    show(tone: Tone, message: string) {
      slot.replaceChildren(notice(tone, message));
    },
    clear() {
      slot.replaceChildren();
    },
  };
}

export function descriptionList(rows: readonly { label: string; id: string }[]) {
  return el(
    "dl",
    part("description-list", "container"),
    ...rows.map((row) =>
      el(
        "div",
        part("description-list", "row"),
        el(
          "dt",
          part("description-list", "term"),
          el("span", part("description-list", "label"), row.label),
        ),
        el("dd", part("description-list", "value", { id: row.id })),
      ),
    ),
  );
}

export function emptyState(glyph: Glyph, title: string, message?: string) {
  return el(
    "div",
    part("empty-state", "container", { role: "status" }),
    icon("empty-state", "icon", glyph),
    el("span", part("empty-state", "title"), title),
    message === undefined ? null : el("span", part("empty-state", "message"), message),
  );
}

export function tableHead(name: string, columns: readonly string[]) {
  return el(
    "div",
    part("table", "head", { role: "row" }),
    el("div", part("table", "head-lead")),
    el(
      "div",
      part("table", "head-name", { role: "columnheader" }),
      el(
        "div",
        part("table", "head-name-label"),
        el("span", part("table", "head-name-text"), name),
      ),
    ),
    ...columns.map((label) =>
      el(
        "div",
        part("table", "head-cell", { role: "columnheader" }),
        el("div", part("table", "head-label"), el("span", part("table", "head-text"), label)),
      ),
    ),
    el("div", part("table", "head-end")),
  );
}

export function tableRow(
  name: Child,
  options: { kind?: "group"; detail?: string; cells?: Node[]; end?: Child } = {},
) {
  return el(
    "div",
    part("table", "row", { "data-kind": options.kind, role: "row" }),
    el("div", part("table", "lead")),
    el(
      "div",
      part("table", "name", { role: "rowheader" }),
      el(
        "div",
        part("table", "name-stack"),
        el("span", part("table", "name-text"), name),
        options.detail === undefined
          ? null
          : el("span", part("table", "name-detail"), options.detail),
      ),
    ),
    ...(options.cells ?? []),
    el("div", part("table", "end", { role: "cell" }), options.end),
  );
}

export function tableCell(value: Child, content?: "secondary" | "technical") {
  return el(
    "div",
    part("table", "cell", { "data-content": content, role: "cell" }),
    el("div", part("table", "cell-value"), value),
  );
}
