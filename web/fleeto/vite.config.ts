import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The component gallery (/gallery) is a development tool. The dev container's watch build
// (`vite build --watch`) and `vite` / vitest include it; a one-off `vite build` (`npm run
// build`, the production image) leaves it out, and `noGallery` fails that build if any of it
// slipped into the bundle.
const watching = process.argv.includes("--watch");

function noGallery(): Plugin {
  return {
    name: "fleeto-no-gallery",
    apply: "build",
    generateBundle(_, bundle) {
      for (const [name, out] of Object.entries(bundle)) {
        const text = out.type === "chunk" ? out.code : "";
        if (/gallery/i.test(name) || /"\/gallery"|Fleeto components/.test(text)) {
          this.error(`The component gallery leaked into the production build (${name}).`);
        }
      }
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const gallery = command === "serve" || mode === "development" || mode === "test" || watching;
  return {
    plugins: [react(), tailwindcss(), ...(gallery ? [] : [noGallery()])],
    define: { __GALLERY__: JSON.stringify(gallery) },
    resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
    test: { environment: "jsdom", setupFiles: ["test/setup.ts"] },
  };
});
