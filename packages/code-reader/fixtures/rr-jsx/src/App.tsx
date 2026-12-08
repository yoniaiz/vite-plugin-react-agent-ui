import { BrowserRouter, Route, Routes } from "react-router";
import { Shell } from "./Shell";
import { Dashboard } from "./pages/Dashboard";
import { UserPage } from "./pages/UserPage";
import { Admin } from "./pages/Admin";
import { Login } from "./pages/Login";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="users/:userId" element={<UserPage />} />
          <Route path="admin/*" element={<Admin />} />
        </Route>
        <Route path="/login" element={<Login />} />
      </Routes>
    </BrowserRouter>
  );
}
