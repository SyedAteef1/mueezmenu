import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kabab Shams Menu",
    short_name: "Kabab Shams",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#1bab4f",
    icons: [{ src: "/menu/logo.webp", sizes: "400x400", type: "image/webp" }],
  };
}
