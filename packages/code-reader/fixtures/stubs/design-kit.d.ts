import type { HTMLAttributes, ReactNode } from "react";

export interface ButtonProps {
  /** Visual style of the button. */
  variant?: "filled" | "light" | "outline";
  /**
   * Height and padding.
   * @default "md"
   */
  size?: "sm" | "md" | "lg" | (string & {});
  disabled?: boolean;
  onClick?: (event: { clientX: number }) => void;
  children?: ReactNode;
}

export declare function Button(props: ButtonProps): ReactNode;

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: number;
  withBorder?: boolean;
}

export declare const Card: {
  (props: CardProps): ReactNode;
  Section(props: { inheritPadding?: boolean; children?: ReactNode }): ReactNode;
  Title(props: { order?: 1 | 2 | 3; children?: ReactNode }): ReactNode;
  Footer(props: { children?: ReactNode }): ReactNode;
};

export declare const Table: {
  (props: { striped?: boolean; children?: ReactNode }): ReactNode;
  Thead(props: { children?: ReactNode }): ReactNode;
  Tbody(props: { children?: ReactNode }): ReactNode;
  Tr(props: { children?: ReactNode }): ReactNode;
  Th(props: { children?: ReactNode }): ReactNode;
  Td(props: { children?: ReactNode }): ReactNode;
};

export declare function createTheme(theme: Record<string, unknown>): Record<string, unknown>;
