import { useState, version, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

type Item = { id: number; name: string };

declare global {
  interface Window {
    __reactVersion: string;
  }
}

function Card({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function useItems() {
  const [items, setItems] = useState<Item[]>([
    { id: 1, name: "First" },
    { id: 2, name: "Second" },
  ]);
  return { items, add: () => setItems((list) => [...list, { id: list.length + 1, name: `Item ${list.length + 1}` }]) };
}

function useHeading() {
  return "Items";
}

function List({ items }: { items: Item[] }) {
  return (
    <Card title={useHeading()}>
      <ul>
        {items.map((item) => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </Card>
  );
}

function usePicked() {
  return useState("");
}

function PayeeInput({ field }: { field: string }) {
  const [picked, setPicked] = usePicked();
  return (
    <div>
      <input value={picked} onChange={(event) => setPicked(event.target.value)} />
    </div>
  );
}

function App() {
  const { items, add } = useItems();
  return (
    <main>
      <List items={items} />
      <PayeeInput field="payee" />
      <button type="button" onClick={add}>
        Add
      </button>
    </main>
  );
}

window.__reactVersion = version;
createRoot(document.getElementById("root")!).render(<App />);
