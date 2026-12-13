import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CroMate",
    short_name: "CroMate",
    description: "Every nutrient counts.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0C0C0E",
    theme_color: "#0C0C0E",
    icons: [192, 512].map((n) => ({
      src: "/" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  };
}
