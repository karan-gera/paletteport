import path from "path"
import { startupProfile } from "./scripts/startup-profile"
import fs from "fs"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const { version } = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "package.json"), "utf-8"),
) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  build: { minify: "terser", terserOptions: { compress: { passes: 2 } } },
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "startup-profile",
      apply: "build",
      generateBundle(_, bundle) {
        const chunks = Object.values(bundle).filter(file => file.type === "chunk")
        const { gzipBytes, groups } = startupProfile(chunks)
        console.log(`static startup JS: ${gzipBytes} bytes gzip`)
        console.log("largest groups (rendered bytes before minification):",
          groups.slice(0, 8).map(([name, bytes]) => `${name} ${bytes}`).join(", "))
      },
    },
  ],
  resolve: {
    // Share the root Slot implementation across Radix triggers and controls.
    dedupe: ["@radix-ui/react-slot"],
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
