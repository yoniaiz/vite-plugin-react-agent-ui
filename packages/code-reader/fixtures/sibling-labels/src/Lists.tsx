import { Checkbox } from "form-kit";

const ITEMS = [
  { id: "recents", label: "Recents", visible: true },
  { id: "home", label: "Home", visible: true },
  { id: "archive", label: "Archive", visible: false },
];

export function Lists() {
  return (
    <div>
      <h1>Lists</h1>
      {ITEMS.filter((item) => item.visible).map((item) => (
        <Checkbox key={item.id} label={item.label} />
      ))}
    </div>
  );
}
