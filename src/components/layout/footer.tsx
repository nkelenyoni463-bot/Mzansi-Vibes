import Link from "next/link";
import { Logo } from "./logo";

export function Footer() {
  return (
    <footer className="mt-8 border-t border-[var(--gold-border)] bg-black">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-7 md:flex-row md:items-center md:justify-between">
        <div>
          <Logo />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[0.8125rem] text-zinc-300">
          <Link className="hover:text-[var(--gold)]" href="/">Home</Link>
          <Link className="hover:text-[var(--gold)]" href="/live">Live</Link>
          <Link className="hover:text-[var(--gold)]" href="/search">Lounge &amp; Shisanyama</Link>
          <Link className="hover:text-[var(--gold)]" href="/events">Events</Link>
          <Link className="hover:text-[var(--gold)]" href="/drinks">Drinks</Link>
          <Link className="hover:text-[var(--gold)]" href="/register/owner">List your venue</Link>
          <Link className="hover:text-[var(--gold)]" href="/account">Account</Link>
          <Link className="hover:text-[var(--gold)]" href="/privacy">Privacy</Link>
          <Link className="hover:text-[var(--gold)]" href="/terms">Terms</Link>
        </div>
      </div>
      <p className="border-t border-black/10 py-3 text-center text-[0.75rem] text-zinc-400">
        © {new Date().getFullYear()} ZIYAWA. POPIA-aligned processing of personal information.
      </p>
    </footer>
  );
}
