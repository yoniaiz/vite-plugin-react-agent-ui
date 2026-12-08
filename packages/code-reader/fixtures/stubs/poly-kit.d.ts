import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

type WithComponent<C extends ElementType, P> = P & { component?: C } & Omit<ComponentPropsWithoutRef<C>, keyof P | "component">;
type WithAs<C extends ElementType, P> = P & { as?: C } & Omit<ComponentPropsWithoutRef<C>, keyof P | "as">;

export interface ActionProps {
  variant?: "solid" | "ghost";
  loading?: boolean;
  children?: ReactNode;
}

export declare function Action<C extends ElementType = "button">(props: WithComponent<C, ActionProps>): ReactNode;

export interface ChipProps {
  label: string;
  tone?: "neutral" | "accent";
}

export declare function Chip<C extends ElementType = "span">(props: WithComponent<C, ChipProps>): ReactNode;

export interface TileProps {
  title: string;
  children?: ReactNode;
}

export declare function Tile<C extends ElementType = "div">(props: WithAs<C, TileProps>): ReactNode;

export interface LinkProps {
  to: string;
  replace?: boolean;
  children?: ReactNode;
}

export declare function Link(props: LinkProps): ReactNode;
