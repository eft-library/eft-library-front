import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "EFT Library",
    short_name: "EFT Library",
    description: "Escape from Tarkov maps, quests, items and game tools.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1e2124",
    theme_color: "#1e2124",
    icons: [
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      { name: "Live Map", url: "/live-map" },
      { name: "Quests", url: "/quest" },
      { name: "Quest Roadmap", url: "/roadmap" },
      { name: "Weapon Modding", url: "/modding" },
    ],
  };
}
