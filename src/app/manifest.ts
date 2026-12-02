import type { MetadataRoute } from "next";

/**
 * Lets Shelf be added to a phone's home screen. There's no offline cache, so
 * the installed app always loads the latest version from Vercel.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shelf",
    short_name: "Shelf",
    description: "Your personal reading tracker.",
    start_url: "/library",
    scope: "/",
    display: "standalone",
    background_color: "#fbf6f8",
    theme_color: "#8a1a45",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
