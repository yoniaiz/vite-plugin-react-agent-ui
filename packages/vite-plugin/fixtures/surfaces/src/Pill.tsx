export function Pill({ label, tone = "plain" }: { label: string; tone?: "plain" | "loud" }) {
  return <span className={`pill pill-${tone}`}>{label}</span>
}
