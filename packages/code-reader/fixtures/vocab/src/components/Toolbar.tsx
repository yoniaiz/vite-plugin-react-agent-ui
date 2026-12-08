import type { ReactNode } from "react";

export default function Toolbar({ children }: { children: ReactNode }) {
  return <div role="toolbar">{children}</div>;
}
