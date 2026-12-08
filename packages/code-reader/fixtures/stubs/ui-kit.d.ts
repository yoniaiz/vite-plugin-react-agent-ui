import type { ReactNode } from "react";

export declare function TextField(props: { label?: string; name?: string; type?: string }): ReactNode;
export declare function Button(props: { children?: ReactNode; type?: "submit" | "button"; onClick?: () => void }): ReactNode;
export declare function Checkbox(props: { label?: string; name?: string }): ReactNode;
export declare function Switch(props: { label?: string }): ReactNode;
export declare function Title(props: { order?: number; children?: ReactNode }): ReactNode;
export declare function Card(props: { children?: ReactNode }): ReactNode;
export declare function TextInput(props: { label?: string; placeholder?: string }): ReactNode;
export declare function PasswordInput(props: { label?: string }): ReactNode;
export declare function NumberInput(props: { label?: string }): ReactNode;
export declare function Textarea(props: { label?: string }): ReactNode;
export declare function DatePickerInput(props: { label?: string }): ReactNode;
export declare function Select(props: { label?: string; data?: unknown[] }): ReactNode;
export declare function SegmentedControl(props: { data?: unknown[]; value?: string; onChange?: (v: string) => void }): ReactNode;
export declare function Slider(props: { label?: string }): ReactNode;
export declare function ActionIcon(props: { "aria-label"?: string; children?: ReactNode }): ReactNode;
export declare function ColorSwatches(props: { label?: string; value?: string; onChange?: (v: string) => void }): ReactNode;
export declare const Menu: {
  (props: { children?: ReactNode }): ReactNode;
  Target(props: { children?: ReactNode }): ReactNode;
  Dropdown(props: { children?: ReactNode }): ReactNode;
  Item(props: { children?: ReactNode; onClick?: () => void }): ReactNode;
};
export declare const Tabs: {
  (props: { children?: ReactNode }): ReactNode;
  List(props: { children?: ReactNode }): ReactNode;
  Tab(props: { value: string; children?: ReactNode }): ReactNode;
};
