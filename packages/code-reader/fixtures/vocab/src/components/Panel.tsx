import type { ReactNode } from "react";

export interface PanelProps {
  /** Shown in the panel header. */
  title: string;
  /** Colour of the left edge. */
  tone?: "info" | "warning" | "danger";
  /** Called when the person closes the panel. */
  onClose?: (reason: "button" | "escape") => void;
  children?: ReactNode;
}

/** A titled box that groups related content. */
export function Panel({ title, tone = "info", onClose, children }: PanelProps) {
  return (
    <section className={`panel panel-${tone}`}>
      <h2>{title}</h2>
      {onClose && <button onClick={() => onClose("button")}>Close</button>}
      {children}
    </section>
  );
}
