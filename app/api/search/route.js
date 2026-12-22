// Busca de produtos em catálogos públicos de lojas brasileiras (server-side, sem chave).
// Fontes VTEX (API pública de catálogo) + Shopify (predictive search público).
// Cada fonte degrada graciosamente: se uma cair, as outras respondem.

const VTEX_STORES = [
  { name: "Authentic Feet", host: "www.authenticfeet.com.br" },
  { name: "Artwalk", host: "www.artwalk.com.br" },
  { name: "Magic Feet", host: "www.magicfeet.com.br" },
  { name: "Kenner", host: "www.kenner.com.br" },
  { name: "Democrata", host: "www.democrata.com.br" },
];

const SHOPIFY_STORES = [{ name: "Havaianas", host: "www.havaianas.com.br" }];

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

async function fetchJson(url, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: ctrl.signal,
      next: { revalidate: 300 },
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function searchVtex(store, q) {
  const url = `https://${store.host}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(q)}&_from=0&_to=9`;
  const data = await fetchJson(url);
  if (!Array.isArray(data)) return [];
  return data.map((p) => {
    const item = p.items?.[0];
    const offer = item?.sellers?.[0]?.commertialOffer;
    const sizes = (p.items || [])
      .map((i) => (i.name || "").replace(/[^\d.,]/g, ""))
      .filter(Boolean);
    return {
      id: `${store.host}:${p.productId}`,
      name: p.productName,
      brand: (p.brand || "").trim(),
      image: item?.images?.[0]?.imageUrl || null,
      price: offer?.Price ?? null,
      store: store.name,
      url: p.link || `https://${store.host}/${p.linkText}/p`,
      sku: p.productReference || item?.itemId || null,
      sizes: [...new Set(sizes)].slice(0, 20),
    };
  });
}

async function searchShopify(store, q) {
  const url = `https://${store.host}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=10&resources[options][unavailable_products]=last`;
  const data = await fetchJson(url);
  const products = data?.resources?.results?.products;
  if (!Array.isArray(products)) return [];
  return products.map((p) => ({
    id: `${store.host}:${p.id}`,
    name: p.title,
    brand: store.name,
    image: p.image || p.featured_image?.url || null,
    price: p.price ? parseFloat(p.price) : null,
    store: store.name,
    url: `https://${store.host}${p.url}`,
    sku: null,
    sizes: [],
  }));
}

export async function GET(request) {
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2) return Response.json({ results: [] });

  const jobs = [
    ...VTEX_STORES.map((s) => searchVtex(s, q)),
    ...SHOPIFY_STORES.map((s) => searchShopify(s, q)),
  ];
  const settled = await Promise.allSettled(jobs);
  let results = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));

  // Dedup por nome normalizado, mantendo o menor preço; ordena por preço.
  const byName = new Map();
  for (const r of results) {
    if (!r.name) continue;
    const key = r.name.toLowerCase().replace(/\s+/g, " ").trim();
    const prev = byName.get(key);
    if (!prev || (r.price != null && (prev.price == null || r.price < prev.price))) {
      byName.set(key, r);
    }
  }
  results = [...byName.values()]
    .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
    .slice(0, 30);

  return Response.json({ results, query: q });
}
