import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SubscribeReturnPage() {
  return (
    <div className="space-y-4 text-center">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Payment received</h1>
      <p className="text-zinc-300">PayFast is confirming your subscription. Your listing publishes as soon as the ITN webhook completes.</p>
      <Link href="/dashboard">
        <Button>Go to owner dashboard</Button>
      </Link>
    </div>
  );
}
