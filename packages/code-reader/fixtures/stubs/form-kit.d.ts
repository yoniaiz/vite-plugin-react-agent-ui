import type { ReactNode } from "react";

export declare function Switch(props: { checked?: boolean; onCheckedChange?: (on: boolean) => void; id?: string }): ReactNode;
export declare function Slot(props: { children?: ReactNode; id?: string }): ReactNode;
export declare const LabelPrimitive: { Root(props: { htmlFor?: string; className?: string; children?: ReactNode }): ReactNode };
export declare const RadioGroup: {
  Root(props: { children?: ReactNode; onValueChange?: (value: string) => void }): ReactNode;
  Item(props: { value: string }): ReactNode;
};
export declare function FormControl(props: { children?: ReactNode }): ReactNode;
export declare function InputLabel(props: { children?: ReactNode }): ReactNode;
export declare function Select(props: { value?: string; onChange?: (value: string) => void; children?: ReactNode }): ReactNode;
export declare const Input: {
  (props: { value?: string; onChange?: (value: string) => void }): ReactNode;
  Wrapper(props: { label?: string; children?: ReactNode }): ReactNode;
};
export declare function Checkbox(props: { label?: string; checked?: boolean }): ReactNode;
