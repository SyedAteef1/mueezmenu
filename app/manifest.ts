import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Food Menu",
    short_name: "Menu",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#7b1a35",
    icons: [{ src: "/menu/logo.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
