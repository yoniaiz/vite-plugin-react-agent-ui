const CSS = `
.aui-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(var(--aui-panel-width), 100vw);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: var(--aui-surface);
  color: var(--aui-text);
  font-family: var(--aui-font);
  border-left: 1px solid var(--aui-border);
  box-shadow: -8px 0 24px -12px color-mix(in srgb, var(--aui-text) 30%, transparent);
}
.aui-backdrop {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: color-mix(in srgb, var(--aui-text) 35%, transparent);
}
.aui-modal {
  width: min(640px, 100%);
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: var(--aui-surface);
  color: var(--aui-text);
  font-family: var(--aui-font);
  border: 1px solid var(--aui-border);
  border-radius: var(--aui-radius);
  box-shadow: 0 16px 48px -16px color-mix(in srgb, var(--aui-text) 45%, transparent);
  overflow: hidden;
}
.aui-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 10px 16px;
  border-bottom: 1px solid var(--aui-border);
}
.aui-mark {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--aui-accent);
  background: color-mix(in srgb, var(--aui-accent) 12%, transparent);
  white-space: nowrap;
}
.aui-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aui-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: calc(var(--aui-radius) - 4px);
  background: transparent;
  color: var(--aui-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.aui-button:hover { color: var(--aui-text); background: color-mix(in srgb, var(--aui-text) 6%, transparent); }
.aui-button:focus-visible, .aui-tab:focus-visible { outline: 2px solid var(--aui-accent); outline-offset: 1px; }
.aui-tabs {
  display: flex;
  gap: 2px;
  padding: 0 12px;
  border-bottom: 1px solid var(--aui-border);
  overflow-x: auto;
}
.aui-tab {
  flex: none;
  max-width: 180px;
  padding: 8px 10px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--aui-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aui-tab[aria-selected="true"] { color: var(--aui-text); border-bottom-color: var(--aui-accent); font-weight: 600; }
.aui-viewport {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
}
.aui-modal .aui-viewport { padding: 20px; }
.aui-state {
  display: grid;
  gap: 8px;
  padding: 16px;
  border: 1px dashed var(--aui-border);
  border-radius: var(--aui-radius);
  color: var(--aui-muted);
  font-size: 14px;
}
.aui-state strong { color: var(--aui-text); font-weight: 600; }
.aui-state details { font-size: 12px; }
.aui-state pre { margin: 6px 0 0; white-space: pre-wrap; word-break: break-word; font-size: 12px; }
.aui-skeleton {
  height: 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--aui-text) 8%, transparent);
  animation: aui-pulse 1.2s ease-in-out infinite;
}
.aui-inline {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  margin: 12px 0;
  background: var(--aui-surface);
  color: var(--aui-text);
  font-family: var(--aui-font);
  border: 1px solid var(--aui-border);
  border-radius: var(--aui-radius);
  overflow: hidden;
}
.aui-inline .aui-viewport { overflow: auto; }
.aui-button[aria-pressed="true"] { color: var(--aui-accent); font-weight: 600; }
.aui-notices {
  position: fixed;
  right: 16px;
  bottom: 16px;
  display: grid;
  gap: 8px;
  max-width: min(360px, calc(100vw - 32px));
  font-family: var(--aui-font);
}
.aui-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 8px 10px 12px;
  background: var(--aui-surface);
  color: var(--aui-text);
  border: 1px solid var(--aui-border);
  border-radius: var(--aui-radius);
  box-shadow: 0 8px 24px -12px color-mix(in srgb, var(--aui-text) 40%, transparent);
  font-size: 13px;
  line-height: 1.4;
}
.aui-notice-text { flex: 1; padding-top: 3px; }
.aui-panel[hidden], .aui-backdrop[hidden], .aui-inline[hidden] { display: none; }
@keyframes aui-pulse { 50% { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .aui-skeleton { animation: none; } }
`;

let adopted: CSSStyleSheet | null = null;

export function adoptFrameStyles(doc: Document) {
  if (adopted) return;
  const sheet = new (doc.defaultView ?? window).CSSStyleSheet();
  sheet.replaceSync(CSS);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  adopted = sheet;
}
