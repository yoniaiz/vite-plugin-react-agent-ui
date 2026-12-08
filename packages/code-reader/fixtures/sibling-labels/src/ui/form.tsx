import { createContext, useContext, useId, type ReactNode } from "react";
import { LabelPrimitive, Slot } from "form-kit";

const ItemContext = createContext({ id: "" });

function Label({ htmlFor, className, children }: { htmlFor?: string; className?: string; children?: ReactNode }) {
  return (
    <LabelPrimitive.Root htmlFor={htmlFor} className={className}>
      {children}
    </LabelPrimitive.Root>
  );
}

export function FormItem({ className, children }: { className?: string; children?: ReactNode }) {
  const id = useId();
  return (
    <ItemContext.Provider value={{ id }}>
      <div className={className}>{children}</div>
    </ItemContext.Provider>
  );
}

export function FormLabel({ className, children }: { className?: string; children?: ReactNode }) {
  const { id } = useContext(ItemContext);
  return (
    <Label htmlFor={`${id}-form-item`} className={className}>
      {children}
    </Label>
  );
}

export function FormControl({ children }: { children?: ReactNode }) {
  const { id } = useContext(ItemContext);
  return <Slot id={`${id}-form-item`}>{children}</Slot>;
}

export function FormDescription({ children }: { children?: ReactNode }) {
  return <p>{children}</p>;
}
