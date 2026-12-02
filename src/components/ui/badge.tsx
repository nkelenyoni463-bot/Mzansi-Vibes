import { cn } from "@/lib/utils";

export function Badge({
  className,
  tone = "gold",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "gold" | "green" | "muted" | "red" }) {
  const tones = {
    gold: "border-[var(--gold-border)] text-[var(--gold)]",
    green: "border-emerald-500/40 text-emerald-300",
    muted: "border-zinc-600 text-zinc-400",
    red: "border-red-500/40 text-red-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs uppercase tracking-wide",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
