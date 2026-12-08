interface TagProps {
  label: string;
  color?: "gray" | "green" | "red";
}

export const Tag = ({ label, color = "gray" }: TagProps) => <span data-color={color}>{label}</span>;
