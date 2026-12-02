import type { MetadataRoute } from "next";
import { searchClubs } from "@/lib/clubs";
import { getSiteUrl } from "@/lib/utils";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const clubs = await searchClubs({});
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/search",
    "/login",
    "/register",
    "/register/owner",
    "/privacy",
    "/terms",
  ].map((path) => ({
    url: `${site}${path || "/"}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.6,
  }));

  return [
    ...staticRoutes,
    ...clubs.map((club) => ({
      url: `${site}/clubs/${club.id}`,
      lastModified: club.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
