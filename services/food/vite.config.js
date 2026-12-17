import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Base "./" keeps asset paths relative so the app works whether served at the
// root domain or under a /<service> path behind the shared ALB.
export default defineConfig({
    plugins: [react()],
    base: "./",
    build: { outDir: "dist" },
});
