/** A Markdown file, parsed at build time by tools/markdown.ts. */
declare module "*.md" {
  // An ambient module can't import by relative path, so the type comes through import().
  // oxlint-disable-next-line typescript/consistent-type-imports
  const blocks: import("./shared/markdown").Block[];
  export default blocks;
}
