import { createRoot } from "react-dom/client";
import { ListBase, useListContext, useNotify, useTheme, type Review } from "list-kit";

const RECORDS: Review[] = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, status: i % 4 === 0 ? "pending" : "accepted", rating: (i % 5) + 1 }));

function ReviewsTitle() {
  const { total } = useListContext();
  const notify = useNotify();
  return <h1 onClick={() => notify("hi")}>{total} reviews</h1>;
}

function Toolbar() {
  const theme = useTheme();
  const { setFilter } = useListContext();
  return (
    <div data-mode={theme.palette.mode}>
      <button onClick={() => setFilter("pending")}>Pending only</button>
    </div>
  );
}

function App() {
  return (
    <ListBase records={RECORDS}>
      <main>
        <ReviewsTitle />
        <Toolbar />
      </main>
    </ListBase>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
