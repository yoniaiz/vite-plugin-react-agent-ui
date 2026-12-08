import { createBrowserRouter } from "react-router";
import { Lists } from "./Lists";
import { Settings } from "./Settings";

export const router = createBrowserRouter([
  { path: "/settings", element: <Settings /> },
  { path: "/lists", element: <Lists /> },
]);
