import { createBrowserRouter } from "react-router";
import { Home } from "./screens/Home";
import { Settings } from "./screens/Settings";

export const router = createBrowserRouter([
  { path: "/", element: <Home /> },
  { path: "/settings", element: <Settings /> },
]);
