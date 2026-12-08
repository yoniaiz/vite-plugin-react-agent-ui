import { memo } from "react";

export const Avatar = memo(function Avatar({ name, size }: { name: string; size?: number }) {
  return <img alt={name} width={size} />;
});
