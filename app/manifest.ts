import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bitácora · Genesis",
    short_name: "Bitácora",
    description: "Registro de peso, presión y comidas para el plan de 12 semanas.",
    start_url: "/",
    display: "standalone",
    background_color: "#14100c",
    theme_color: "#14100c",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
