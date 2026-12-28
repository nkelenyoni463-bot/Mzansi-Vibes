"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import type { Profile } from "@/lib/types";

export function Navbar({ profile }: { profile: Profile | null }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  async function logout() {
    sessionStorage.removeItem("ziyawa_pending_club");
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const links = [
    { href: "/", label: "Discover" },
    { href: "/live", label: "Live" },
    { href: "/events", label: "Events" },
    { href: "/drinks", label: "Drinks" },
    { href: "/search", label: "Search" },
    ...(profile ? [{ href: "/favorites", label: "Favorites" }] : []),
    ...(profile?.role === "club_owner" ? [{ href: "/dashboard", label: "Owner" }] : []),
    ...(profile?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
    ...(profile ? [{ href: "/account", label: "Account" }] : []),
  ];

  return (
    <header className="site-navbar sticky top-0 z-50 border-b border-[var(--gold-border)] bg-black/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
        <Logo />
        <nav className="site-navbar-links hidden items-center gap-6 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="site-navbar-link">
              {l.href === "/account" && profile?.profile_image_url && (
                <Image
                  src={profile.profile_image_url}
                  alt=""
                  width={28}
                  height={28}
                  unoptimized
                  className="site-navbar-profile-image"
                />
              )}
              {l.label}
            </Link>
          ))}
          {profile ? (
            <Button variant="outline" size="sm" onClick={logout}>
              Log out
            </Button>
          ) : (
            <div className="flex gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Join</Button>
              </Link>
            </div>
          )}
        </nav>
        <button
          className="site-navbar-menu-toggle text-[var(--gold)] md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="site-navbar-mobile-menu space-y-3 border-t border-[var(--gold-border)] px-4 py-4 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="site-navbar-mobile-link text-zinc-200"
              onClick={() => setOpen(false)}
            >
              {l.href === "/account" && profile?.profile_image_url && (
                <Image
                  src={profile.profile_image_url}
                  alt=""
                  width={28}
                  height={28}
                  unoptimized
                  className="site-navbar-profile-image"
                />
              )}
              {l.label}
            </Link>
          ))}
          {profile ? (
            <Button variant="outline" onClick={logout} className="w-full">
              Log out
            </Button>
          ) : (
            <div className="flex flex-col gap-2">
              <Link href="/login">
                <Button variant="outline" className="w-full">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button className="w-full">Join as Vibe Seeker</Button>
              </Link>
              <Link href="/register/owner">
                <Button variant="ghost" className="w-full">
                  List a club
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
