import { createBrowserRouter } from "react-router";
import { Notifications } from "./Notifications";
import { Profile } from "./Profile";
import { Team } from "./Team";

export const router = createBrowserRouter([
  { path: "/notifications", element: <Notifications /> },
  { path: "/profile", element: <Profile /> },
  { path: "/team", element: <Team /> },
]);
