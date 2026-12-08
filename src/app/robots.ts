import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";
import { isPublicIndexingEnabled } from "@/lib/seo/indexing";

export default function robots(): MetadataRoute.Robots {
  const base = getEnv().APP_URL.replace(/\/$/, "");
  if (!isPublicIndexingEnabled()) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
      sitemap: `${base}/sitemap.xml`,
    };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api",
        "/en/restaurant/reserve",
        "/ru/restaurant/reserve",
        "/en/restaurant/manage",
        "/ru/restaurant/manage",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}