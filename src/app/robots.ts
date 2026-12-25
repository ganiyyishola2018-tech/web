import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/$", "/verify", "/trust", "/privacy"], disallow: "/" } };
}
