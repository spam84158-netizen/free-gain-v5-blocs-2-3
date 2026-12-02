/**
 * Configuration Vite pour déploiement HORS de lovable.app
 * Usage : VITE_USE_NATIVE_OAUTH=true bun run build
 *
 * Remplace @lovable.dev/vite-tanstack-config par les plugins standards.
 * À utiliser sur Vercel, Railway, Render, VPS, etc.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import path from "path";

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: "react", autoCodeSplitting: true }),
    tanstackStart({ server: { entry: "server" } }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
    // Packages Lovable optionnels — remplacés par des stubs vides si absents
    conditions: ["browser"],
  },
  optimizeDeps: {
    exclude: ["@lovable.dev/cloud-auth-js", "@lovable.dev/ai-gateway", "@lovable.dev/vite-tanstack-config"],
  },
  define: {
    // Marque explicitement la build comme "hors Lovable"
    "__LOVABLE_ENV__": JSON.stringify("external"),
  },
  build: {
    rollupOptions: {
      external: (id) => id.startsWith("@lovable.dev/"),
    },
  },
});
