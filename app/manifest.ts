import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FacilFitness",
    short_name: "FacilFitness",
    description: "Peso, comida, ejercicio y salud en un solo lugar.",
    start_url: "/",
    display: "standalone",
    background_color: "#d8e8df",
    theme_color: "#d8e8df",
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
