import { createBrowserRouter, createRoutesFromElements, Route } from "react-router";

function Root() {
  return <h1>Root</h1>;
}

function About() {
  return <p>About us</p>;
}

export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<Root />}>
      <Route path="about" element={<About />} />
    </Route>,
  ),
);
