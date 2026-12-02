import Image from "next/image";
import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" aria-label="Mzansi Vibes home" className="inline-flex items-center">
      <Image
        src="/mzansi-vibes-logo.png"
        alt="Mzansi Vibes — Find Your Vibe. Anywhere in Mzansi."
        width={compact ? 56 : 168}
        height={compact ? 56 : 95}
        priority
        className={compact ? "h-10 w-10 object-contain" : "h-12 w-[8.4rem] object-contain"}
      />
    </Link>
  );
}
