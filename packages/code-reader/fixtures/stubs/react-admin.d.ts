import type { ComponentType, ReactElement, ReactNode } from "react";

type View = ComponentType | ReactElement;

export declare function Admin(props: {
  dashboard?: ComponentType;
  layout?: ComponentType<{ children?: ReactNode }>;
  loginPage?: ComponentType | false;
  authProvider?: unknown;
  dataProvider?: unknown;
  children?: ReactNode;
}): ReactNode;
export declare function Resource(props: { name: string; list?: View; edit?: View; create?: View; show?: View; icon?: ComponentType; children?: ReactNode }): ReactNode;
export declare function CustomRoutes(props: { noLayout?: boolean; children?: ReactNode }): ReactNode;
export declare function List(props: { children?: ReactNode }): ReactNode;
export declare function Datagrid(props: { children?: ReactNode }): ReactNode;
export declare function TextField(props: { source: string; label?: string }): ReactNode;
export declare function SimpleForm(props: { children?: ReactNode }): ReactNode;
export declare function TextInput(props: { source: string; label?: string }): ReactNode;
export declare function Layout(props: { children?: ReactNode }): ReactNode;
