/**
 * The Lucide glyphs the app draws, as SELF's icon catalog (designs systems/self/icons/catalog.json)
 * gives them, ISC license (MIT for the icons derived from Feather). Each glyph is a list of SVG
 * elements on a 24 grid; SELF sets the stroke width with --size-icon-stroke.
 */
export const GLYPHS = {
  "chevron-left": [["path", { d: "m15 18-6-6 6-6" }]],
  "chevron-right": [["path", { d: "m9 18 6-6-6-6" }]],
  x: [
    ["path", { d: "M18 6 6 18" }],
    ["path", { d: "m6 6 12 12" }],
  ],
  "chevron-down": [["path", { d: "m6 9 6 6 6-6" }]],
  "circle-alert": [
    ["circle", { cx: 12, cy: 12, r: 10 }],
    ["line", { x1: 12, x2: 12, y1: 8, y2: 12 }],
    ["line", { x1: 12, x2: 12.01, y1: 16, y2: 16 }],
  ],
  "circle-check": [
    ["circle", { cx: 12, cy: 12, r: 10 }],
    ["path", { d: "m16 9-5.5 5.5L8 12" }],
  ],
  info: [
    ["circle", { cx: 12, cy: 12, r: 10 }],
    ["path", { d: "M12 16v-4" }],
    ["path", { d: "M12 8h.01" }],
  ],
  "triangle-alert": [
    ["path", { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" }],
    ["path", { d: "M12 9v4" }],
    ["path", { d: "M12 17h.01" }],
  ],
  "log-out": [
    ["path", { d: "m16 17 5-5-5-5" }],
    ["path", { d: "M21 12H9" }],
    ["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }],
  ],
  search: [
    ["path", { d: "m21 21-4.34-4.34" }],
    ["circle", { cx: 11, cy: 11, r: 8 }],
  ],
} as const satisfies Record<
  string,
  readonly (readonly [string, Record<string, string | number>])[]
>;

export type Glyph = keyof typeof GLYPHS;

const ATTRIBUTE_NAME = /^[a-z][a-z-]*$/;

/**
 * A glyph's elements as SVG markup, stroked in the current color. The catalog is the app's own
 * data, but names and values are still checked and escaped so the markup can't break out.
 */
export function glyphMarkup(glyph: Glyph): string {
  const elements: readonly (readonly [string, Record<string, string | number>])[] = GLYPHS[glyph];
  return elements
    .map(([element, attributes]) => {
      const pairs = Object.entries(attributes)
        .filter(([name]) => ATTRIBUTE_NAME.test(name))
        .map(([name, value]) => `${name}="${String(value).replace(/[&"<>]/g, "")}"`)
        .join(" ");
      const tag = ATTRIBUTE_NAME.test(element) ? element : "g";
      return `<${tag} ${pairs} fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="stroke-width: var(--size-icon-stroke)"></${tag}>`;
    })
    .join("");
}
