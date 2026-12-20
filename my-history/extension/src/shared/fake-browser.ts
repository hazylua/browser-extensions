/**
 * Just enough of the WebExtension `browser` object for flows under test: storage.local in
 * memory. Tests mock "wxt/browser" with it.
 */
export function fakeBrowser() {
  let items: Record<string, unknown> = {};
  const local = {
    get: async (key: string) => (key in items ? { [key]: structuredClone(items[key]) } : {}),
    set: async (values: Record<string, unknown>) => {
      items = { ...items, ...structuredClone(values) };
    },
    remove: async (keys: string | string[]) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        delete items[key];
      }
    },
    clear: () => {
      items = {};
    },
  };
  return { storage: { local } };
}
