import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tasty Town Restaurant",
    short_name: "Tasty Town",
    start_url: "/",
    display: "standalone",
    background_color: "#17100c",
    theme_color: "#17100c",
    icons: [{ src: "/menu/logo.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
