import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "IDENTRA", short_name: "IDENTRA", description: "Every asset. One identity.", start_url: "/home", scope: "/", display: "standalone", orientation: "portrait",
    background_color: "#F8FAFC", theme_color: "#F8FAFC", categories: ["utilities", "security"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Check a device", url: "/verify" }, { name: "Register a device", url: "/register" }, { name: "Report lost or stolen", url: "/report" }],
  };
}
