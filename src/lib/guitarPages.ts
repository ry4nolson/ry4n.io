import type { Guitar } from "./guitars.server";

/** the words for every guitar, once the wall's been loaded. saves a trip to the server when you tap one */
export const guitarPages = new Map<string, Guitar>();
