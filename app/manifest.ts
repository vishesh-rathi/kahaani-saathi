import type { MetadataRoute } from "next";
import { appName } from "@/lib/name";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: appName("en"),
    short_name: appName("en"),
    description: "Help your child read, even if you cannot read yourself.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf1dc",
    theme_color: "#fbf1dc",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
