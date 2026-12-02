import { getSiteUrl } from "@/lib/utils";

export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
