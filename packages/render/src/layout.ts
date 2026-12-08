export interface LayoutFacts {
  empty: boolean;
  overflows: boolean;
  scrolls: boolean;
  width: number;
  height: number;
  visibleHeight: number;
  overflow?: { by: number; element: string };
}

const CONTENTFUL = "img,svg,canvas,video,audio,iframe,input,select,textarea,button,progress,meter,hr";
const MAX_ELEMENTS = 3000;
const TOLERANCE = 1;
const SNIPPET = 40;

function describe(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const role = element.getAttribute("role");
  const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  const snippet = text.length > SNIPPET ? `${text.slice(0, SNIPPET)}…` : text;
  return `<${tag}${role ? ` role="${role}"` : ""}>${snippet ? ` "${snippet}"` : ""}`;
}

function hasSize(element: Element) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function measureLayout(content: HTMLElement, viewport: HTMLElement): LayoutFacts {
  const box = content.getBoundingClientRect();
  const port = viewport.getBoundingClientRect();
  const text = (content.innerText ?? content.textContent ?? "").trim();
  const contentful = Array.from(content.querySelectorAll(CONTENTFUL)).some(hasSize);
  const empty = text === "" && !contentful;

  let widest: { right: number; element: Element } | null = null;
  const elements = content.querySelectorAll("*");
  for (let index = 0; index < elements.length && index < MAX_ELEMENTS; index += 1) {
    const element = elements[index];
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    if (!widest || rect.right > widest.right) widest = { right: rect.right, element };
  }

  const scrollOverflow = viewport.scrollWidth - viewport.clientWidth;
  const elementOverflow = widest ? widest.right - port.right : 0;
  const by = Math.round(Math.max(scrollOverflow, elementOverflow, content.scrollWidth - content.clientWidth));
  const overflows = by > TOLERANCE;

  return {
    empty,
    overflows,
    scrolls: viewport.scrollHeight - viewport.clientHeight > TOLERANCE,
    width: Math.round(box.width),
    height: Math.round(Math.max(box.height, content.scrollHeight)),
    visibleHeight: Math.round(viewport.clientHeight),
    ...(overflows && widest ? { overflow: { by, element: describe(widest.element) } } : {}),
  };
}
