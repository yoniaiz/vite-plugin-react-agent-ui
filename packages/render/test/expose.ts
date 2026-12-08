import { components, hooks, tokens, vocabulary } from "virtual:render-test-table";
import { createRenderHost, type RenderHost } from "../src/index.ts";

declare global {
  interface Window {
    __render: RenderHost;
    __closed: unknown[];
  }
}

window.__closed = [];
window.__render = createRenderHost({ components, vocabulary, tokens, capabilities: hooks });
window.__render.onClose((event) => window.__closed.push(event));
