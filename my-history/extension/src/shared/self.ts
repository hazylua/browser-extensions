import { GLYPHS, type Glyph } from "./icons";

/**
 * SELF Web's components as DOM builders for the extension's pages: the same markup the server's
 * Astro components write (server/src/shared/self/), built with DOM calls so no page needs HTML
 * strings or a framework.
 */

export type Child = Node | string | null | undefined | false;
type Attributes = Record<string, string | number | boolean | undefined>;

/** An element with attributes and children. `false` and `undefined` attributes are left off. */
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

/** The attributes that make an element a SELF part. */
export function part(scope: string, name: string, more: Attributes = {}): Attributes {
  return { "data-scope": scope, "data-part": name, ...more };
}

const SVG = "http://www.w3.org/2000/svg";

/** A glyph drawn as the part `name` of the component `scope`, stroked in the current color. */
export function icon(scope: string, name: string, glyph: Glyph): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("data-scope", scope);
  svg.setAttribute("data-part", name);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const [tag, attributes] of GLYPHS[glyph]) {
    const shape = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes)) {
      shape.setAttribute(key, String(value));
    }
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", "currentColor");
    shape.setAttribute("stroke-linecap", "round");
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("vector-effect", "non-scaling-stroke");
    shape.setAttribute("style", "stroke-width: var(--size-icon-stroke)");
    svg.append(shape);
  }
  return svg;
}

/** SELF's Wordmark with only the scheme and the name: "://name". */
export function wordmark(href: string, name: string, held?: string, label?: string) {
  return el(
    "a",
    part("wordmark", "container", {
      "data-size": "title",
      "data-held": held,
      href,
      "aria-label": label,
    }),
    el("span", part("wordmark", "scheme", { dir: "ltr" }), "://"),
    el("span", part("wordmark", "name", { dir: "ltr" }), name),
  );
}

export type ButtonOptions = {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "link" | "icon";
  size?: "md" | "sm";
  held?: string;
  icon?: Glyph;
  type?: "button" | "submit";
} & Attributes;

/** A SELF Button. Its type defaults to "button", so it never submits by accident. */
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

/** A SELF Panel: a titled region whose body holds `children`. */
export function panel(
  options: { title: string; id: string; description?: string; body?: "flush"; actions?: Child },
  ...children: Child[]
) {
  return el(
    "section",
    part("panel", "container", { "data-body": options.body, "aria-labelledby": options.id }),
    el(
      "div",
      part("panel", "head"),
      el(
        "div",
        part("panel", "heading"),
        el("h2", part("panel", "title", { id: options.id }), options.title),
        options.description === undefined
          ? null
          : el("p", part("panel", "description"), options.description),
      ),
      options.actions ? el("div", part("panel", "actions"), options.actions) : null,
    ),
    el("div", part("panel", "body"), el("div", part("panel", "content"), ...children)),
  );
}

/**
 * A SELF Link. One that leaves the extension shows the external glyph; it and any link marked
 * `newTab` open in a new tab.
 */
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

/** A SELF Field: a label above its control, an optional description and an error line. */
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

/** Shows or clears a field's error, marking its control invalid to match. */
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

/** A SELF Text control around a native input, which carries the value part. */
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

/**
 * A SELF Checkbox around a native checkbox, which keeps focus, keys and the hit area and sits
 * over the drawn box, transparent. The drawn box follows the native state (shared/self.css).
 */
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
    el("span", part("checkbox", "box"), input, icon("checkbox", "mark", "check")),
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

/** A SELF Notice, announced as an alert for danger and as a status otherwise. */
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

/**
 * A place for one result line: empty until `show` puts a Notice in it. Screen readers hear each
 * new notice through its own role.
 */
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

/** A SELF Description list on dl, whose values the page fills by id. */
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

/** A SELF Table's header: an empty lead, the name column, the value columns and the end. */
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

/** One row of a SELF Table: the name (with an optional detail line), cells and end actions. */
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
