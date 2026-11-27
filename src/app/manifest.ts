import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vila Fratelli Pizzaria",
    short_name: "Vila Fratelli",
    description: "Peça pizzas online para entrega ou retirada.",
    start_url: "/",
    display: "standalone",
    background_color: "#fdf9f2",
    theme_color: "#c0262f",
    lang: "pt-BR",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
