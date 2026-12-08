import type { ReactNode } from "react";

export function Card(props: { title: string; children?: ReactNode }) {
  return (
    <section>
      <h3>{props.title}</h3>
      {props.children}
    </section>
  );
}
