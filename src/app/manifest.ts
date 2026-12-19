import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Put Hisab — Group Trip Expense Splitter",
    short_name: "Put Hisab",
    description:
      "Split group trip bills, track shared pools, and settle up with 1-tap UPI QR.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f9f7f2",
    theme_color: "#222926",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
