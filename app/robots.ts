import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/** این برنامه داخلی درمانگاه است؛ فقط صفحه اصلی عمومی اعلام می‌شود. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/patients",
          "/reception",
          "/visits",
          "/pharmacy",
          "/services",
          "/cashier",
          "/reports",
          "/settings",
          "/insurance",
          "/help",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
