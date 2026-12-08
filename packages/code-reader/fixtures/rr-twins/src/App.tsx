import { BrowserRouter, Route, Routes } from "react-router";
import { Schedules } from "./pages/Schedules";
import { MobileSchedules } from "./pages/MobileSchedules";
import { Rules } from "./pages/Rules";

export function App({ narrow }: { narrow: boolean }) {
  return (
    <BrowserRouter>
      {narrow ? (
        <Routes>
          <Route path="/schedules" element={<MobileSchedules />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/schedules" element={<Schedules />} />
          <Route path="/rules" element={<Rules />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}
