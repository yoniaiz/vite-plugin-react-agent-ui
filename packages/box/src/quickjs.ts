import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from "quickjs-emscripten-core";

let modulePromise: Promise<QuickJSWASMModule> | undefined;

export function loadQuickJS(): Promise<QuickJSWASMModule> {
  modulePromise ??= import("@jitl/quickjs-asmjs-mjs-release-sync").then((variant) =>
    newQuickJSWASMModuleFromVariant(variant.default),
  );
  return modulePromise;
}

export function discardQuickJS(): void {
  modulePromise = undefined;
}
