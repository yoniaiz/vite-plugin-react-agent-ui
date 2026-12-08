import type { ReactNode } from "react";

/** Old button from the first version of the app. */
export function Button({ children, primary }: { children: ReactNode; primary?: boolean }) {
  return <button className={primary ? "old-primary" : "old"}>{children}</button>;
}
