const PAGES = [
  { path: "/", label: "Start", summary: "Prompts that span pages" },
  { path: "/profile", label: "Profile", summary: "Simple form" },
  { path: "/checkout", label: "Checkout", summary: "Complex form with notes" },
  { path: "/settings", label: "Settings", summary: "Closed tabs and sections" },
  { path: "/orders", label: "Orders", summary: "Table, row menus, a confirm" },
  { path: "/payment", label: "Payment", summary: "Secret fields" },
  { path: "/projects", label: "Projects", summary: "Archive with Undo" },
  { path: "/board", label: "Board", summary: "Drag and drop" },
  { path: "/display", label: "Display", summary: "Sliders and a radio group" },
  { path: "/embeds", label: "Embeds", summary: "Web components and iframes" },
] as const

export { PAGES }
