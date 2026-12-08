import { createTheme, type MantineColorsTuple } from "@mantine/core";

const brand: MantineColorsTuple = [
  "#eef0ff",
  "#dadfff",
  "#b2bbfb",
  "#8795f6",
  "#6474f2",
  "#4d5ff0",
  "#4155f0",
  "#3346d6",
  "#2b3ec0",
  "#1f34aa",
];

export const theme = createTheme({
  primaryColor: "brand",
  colors: { brand },
  defaultRadius: "md",
  fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  headings: { fontWeight: "650" },
});
