/** Fotos reais do cardápio (pizzas) para as áreas grandes do site, com as ilustrativas como reserva (as de IA/banco de imagens não contam). */
const PREFERRED = ["fratelli", "calabresa", "portuguesa", "marguerita", "margherita", "frango-com-catupiry", "5-queijos", "pepperoni", "camarao", "lombo", "bacon", "atum"];
export const STOCK = { hero: "/images/hero-forno.webp", about: "/images/sobre-mesa.webp", cta: "/images/cta-fatia.webp", extra: "/images/menu/bufala.webp" };

export function realPizzaPhotos(products: { slug: string; type: string; imageUrl: string | null }[]) {
  const pizzas = products.filter((p) => p.type === "pizza" && p.imageUrl && !p.imageUrl.startsWith("/images/menu/") && !p.imageUrl.includes("/ilustrativas/"));
  const rank = (slug: string) => {
    const i = PREFERRED.indexOf(slug);
    return i === -1 ? 999 : i;
  };
  return [...pizzas].sort((a, b) => rank(a.slug) - rank(b.slug)).map((p) => ({ src: p.imageUrl!, slug: p.slug }));
}
