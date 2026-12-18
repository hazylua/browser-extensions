import { z } from "zod";

// Zod compiles object parsers with new Function when it may, and tests for it as each object
// schema is made. The app's script policy forbids eval, and Firefox reports every refused attempt
// as a console error. Importing z from here sets the switch before any module makes a schema.
z.config({ jitless: true });

export { z };
