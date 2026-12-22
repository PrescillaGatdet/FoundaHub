import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/data/blog";

// The public site and blog are indexable; the signed-in app is not.
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/admin", "/stories", "/settings", "/sign-in", "/sign-up"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
