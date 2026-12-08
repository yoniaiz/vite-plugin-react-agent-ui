import { Action, Chip, Link, Tile } from "poly-kit";

export function Home() {
  return (
    <div>
      <Action component={Link} to="/invoices" variant="ghost">
        Invoices
      </Action>
      <Action loading>Save</Action>
      <Chip component={Link} to="/tags/new" label="New" />
      <Tile as={Link} to="/reports" title="Reports" />
    </div>
  );
}
