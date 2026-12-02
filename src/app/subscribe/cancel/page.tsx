import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SubscribeCancelPage() {
  return (
    <div className="space-y-4 text-center">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Payment cancelled</h1>
      <p className="text-zinc-300">Your profile stays hidden until a successful R200 subscription payment.</p>
      <Link href="/subscribe">
        <Button>Try again</Button>
      </Link>
    </div>
  );
}
