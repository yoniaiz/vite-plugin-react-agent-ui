import type { ReactNode } from "react";

export function Button({ children, ...rest }: { children?: ReactNode; type?: "submit" | "button"; onClick?: () => void }) {
  return (
    <button type="button" {...rest}>
      {children}
    </button>
  );
}
