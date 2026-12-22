import path from "node:path";
import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
import netlifyPlugin from "@netlify/vite-plugin-react-router";
import type { Plugin } from "vite";
import { generateOgImages } from "./og/generate";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// react-router loads this config several times per build (client, server,
// netlify). keep one generation per process on globalThis.
const g = globalThis as { __ogRun?: Promise<number> };

function ogImages(): Plugin {
  const includeDrafts = process.env.VITE_SHOW_DRAFTS === "true" || process.env.NODE_ENV === "development";
  return {
    name: "og-images",
    async buildStart() {
      g.__ogRun ??= generateOgImages(__dirname, console.log, includeDrafts);
      await g.__ogRun;
    },
  };
}

export default defineConfig({
  plugins: [ogImages(), reactRouter(), netlifyPlugin()],
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    host: true,
  },
  publicDir: "public",
});
