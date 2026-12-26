import path from "path"
import fs from "fs"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { compactColorNames } from "./scripts/compactColorNames"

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
    compactColorNames(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
