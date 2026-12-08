import { defineConfig } from "vite";
import { renderTestConfig, STRICT_CSP } from "./config.ts";

export default defineConfig(renderTestConfig({ app: "demo", csp: process.env.RENDER_CSP ? STRICT_CSP : undefined }));
