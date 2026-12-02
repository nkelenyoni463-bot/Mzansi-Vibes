import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--gold-border)] bg-[#111111] shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
