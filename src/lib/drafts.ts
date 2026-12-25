/** drafts show in `npm run dev` and on netlify deploy previews, never on the live site */
export const SHOW_DRAFTS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DRAFTS === "true";
