import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Live } from "../../src/types.ts";

interface Item {
  id: string;
  name: string;
  amount: number;
  tags: string[];
}

interface Bench {
  mount(count: number): number;
  update(count: number): number;
  unmount(): number;
  rows(): number;
  query(): { mounted: number; data: number; read: number; instances: number } | null;
}

declare global {
  interface Window {
    bench: Bench;
  }
}

function makeItems(count: number, version: number): Item[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `item_${i}`,
    name: `Item ${i} v${version}`,
    amount: (i * 7 + version) / 4,
    tags: i % 3 === 0 ? ["a"] : ["b", "c"],
  }));
}

function Row({ item, onSelect }: { item: Item; onSelect: (id: string) => void }) {
  return (
    <li className="row" onClick={() => onSelect(item.id)}>
      <span>{item.name}</span>
      <strong>{item.amount.toFixed(2)}</strong>
    </li>
  );
}

function List({ items, onSelect }: { items: Item[]; onSelect: (id: string) => void }) {
  return (
    <ul>
      {items.map((item) => (
        <Row key={item.id} item={item} onSelect={onSelect} />
      ))}
    </ul>
  );
}

const root = createRoot(document.getElementById("root")!);
let selected = "";
const select = (id: string) => {
  selected = id;
};

function timed(render: () => void) {
  const start = performance.now();
  flushSync(render);
  return performance.now() - start;
}

window.bench = {
  mount: (count) => timed(() => root.render(<List items={makeItems(count, 0)} onSelect={select} />)),
  update: (count) => timed(() => root.render(<List items={makeItems(count, 1)} onSelect={select} />)),
  unmount: () => timed(() => root.render(null)),
  rows: () => document.querySelectorAll(".row").length + selected.length * 0,
  query: () => {
    const live = (window as { __live?: Live }).__live;
    if (!live) return null;
    let start = performance.now();
    const instances = live.mounted().length;
    const mounted = performance.now() - start;
    start = performance.now();
    live.data("item");
    const data = performance.now() - start;
    start = performance.now();
    live.read("List.items");
    const read = performance.now() - start;
    return { mounted, data, read, instances };
  },
};
