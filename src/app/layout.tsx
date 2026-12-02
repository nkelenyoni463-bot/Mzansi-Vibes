import { DM_Sans, Space_Grotesk } from "next/font/google";
import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { AmbientMusic } from "@/components/layout/ambient-music";
import { getSessionUser } from "@/lib/auth";

const sans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: {
    default: "ZIYAWA — Find the vibe",
    template: "%s · ZIYAWA",
  },
  description: "Discover South African clubs and venues. Nightlife, menus, hours, and more.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSessionUser();
  return (
    <html lang="en-ZA">
      <body className={`${sans.variable} ${display.variable} min-h-screen font-sans antialiased`}>
        <Navbar profile={profile} />
        <AmbientMusic />
        <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
