// Busca de produtos em catálogos públicos (server-side, sem chave).
// Fontes testadas em 22/12/2026:
//  VTEX (API pública de catálogo) — lojas e marcas BR abaixo, todas responderam.
//  Shopify predictive search — Havaianas (pode responder 403 em alguns IPs; degrada).
// Não funcionam sem chave: GOAT (403 Cloudflare), StockX (403), Nike BR (403),
// Centauro/Netshoes (403), Melissa/Rider (Oracle Commerce, sem catálogo público),
// Ipanema/Grendha/Cartago/Zaxy/Arezzo/Schutz/Vans/Converse/Puma BR (sem API pública),
// TheSneakerDB (fora do ar), sneakersapi.dev (401, exige chave).
// Cada fonte degrada graciosamente: se uma cair, as outras respondem.

const VTEX_STORES = [
  // multi-marca sneaker
  { name: "Authentic Feet", host: "www.authenticfeet.com.br", multi: true },
  { name: "Artwalk", host: "www.artwalk.com.br", multi: true },
  { name: "Magic Feet", host: "www.magicfeet.com.br", multi: true },
  // marcas streetwear / lifestyle
  { name: "DC Shoes", host: "www.dcshoes.com.br", keys: ["dc shoes", "dc"] },
  { name: "Öus", host: "www.ous.com.br", keys: ["ous", "öus"] },
  { name: "Reserva", host: "www.usereserva.com", keys: ["reserva"] },
  { name: "Osklen", host: "www.osklen.com.br", keys: ["osklen"] },
  { name: "Quiksilver", host: "www.quiksilver.com.br", keys: ["quiksilver"] },
  { name: "Calvin Klein", host: "www.calvinklein.com.br", keys: ["calvin klein", "ck"] },
  { name: "Farm", host: "www.farmrio.com.br", keys: ["farm"] },
  { name: "New Balance", host: "www.newbalance.com.br", keys: ["new balance", "nb", "990", "550", "530"] },
  { name: "Asics", host: "www.asics.com.br", keys: ["asics", "gel"] },
  { name: "Mizuno", host: "www.mizuno.com.br", keys: ["mizuno"] },
  { name: "Olympikus", host: "www.olympikus.com.br", keys: ["olympikus"] },
  { name: "Fila", host: "www.fila.com.br", keys: ["fila"] },
  { name: "Umbro", host: "www.umbro.com.br", keys: ["umbro"] },
  { name: "Penalty", host: "www.penalty.com.br", keys: ["penalty"] },
  // marcas brasileiras
  { name: "Kenner", host: "www.kenner.com.br", keys: ["kenner", "sandália", "sandalia"] },
  { name: "Democrata", host: "www.democrata.com.br", keys: ["democrata"] },
  { name: "Ferracini", host: "www.ferracini.com.br", keys: ["ferracini"] },
  { name: "West Coast", host: "www.westcoast.com.br", keys: ["west coast"] },
  { name: "Santa Lolla", host: "www.santalolla.com.br", keys: ["santa lolla"] },
  { name: "Capodarte", host: "www.capodarte.com.br", keys: ["capodarte"] },
  { name: "Dakota", host: "www.dakota.com.br", keys: ["dakota"] },
  { name: "Usaflex", host: "www.usaflex.com.br", keys: ["usaflex"] },
  { name: "Piccadilly", host: "www.piccadilly.com.br", keys: ["piccadilly"] },
  { name: "Bottero", host: "www.bottero.net", keys: ["bottero"] },
  { name: "C&A", host: "www.cea.com.br", keys: ["c&a", "cea"] },
];

const SHOPIFY_STORES = [
  { name: "Havaianas", host: "www.havaianas.com.br", keys: ["havaianas", "chinelo"] },
];

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

const norm = (s) =>
  (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// Busca em português: sinônimos de cor/modelo e remoção de palavras genéricas.
const SYNONYMS = {
  branco: "white", branca: "white", preto: "black", preta: "black",
  vermelho: "red", azul: "blue", verde: "green", amarelo: "yellow",
  cinza: "grey", rosa: "pink", roxo: "purple", marrom: "brown",
  bege: "beige", laranja: "orange", dourado: "gold", prateado: "silver",
  "branco e preto": "panda", "preto e branco": "panda",
};
const GENERIC = new Set(["tenis", "tênis", "sapato", "sapatos", "calcado", "calçado", "par", "de", "do", "da", "e", "o", "a"]);

function queryVariants(q) {
  const n = norm(q);
  const variants = new Set([q.trim()]);
  // frase de cor -> apelido conhecido (panda)
  for (const [pt, en] of Object.entries(SYNONYMS)) {
    if (pt.includes(" ") && n.includes(norm(pt))) {
      variants.add(n.replace(norm(pt), en));
    }
  }
  const words = n.split(" ").filter(Boolean);
  const translated = words.map((w) => SYNONYMS[w] || w);
  if (translated.join(" ") !== n) variants.add(translated.join(" "));
  const core = words.filter((w) => !GENERIC.has(w));
  if (core.length && core.join(" ") !== n) variants.add(core.join(" "));
  const coreTranslated = core.map((w) => SYNONYMS[w] || w).join(" ");
  if (coreTranslated && coreTranslated !== n) variants.add(coreTranslated);
  return [...variants].slice(0, 3);
}

const CODE_RE = /^[A-Za-z]{0,4}\d{3,}[- ]?[A-Za-z0-9]{0,6}$/;
function looksLikeCode(q) {
  const t = q.trim();
  return CODE_RE.test(t) && /\d/.test(t) && !/\s/.test(t.replace(/[- ]/g, ""));
}
const codeKey = (s) => norm(s).replace(/[^a-z0-9]/g, "");

async function fetchJson(url, ms = 7000) {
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
  const url = `https://${store.host}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(q)}&_from=0&_to=5`;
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
      priceUsd: null,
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
    priceUsd: null,
    store: store.name,
    url: `https://${store.host}${p.url}`,
    sku: null,
    sizes: [],
  }));
}

function pickStores(q) {
  const n = norm(q);
  const all = [
    ...VTEX_STORES.map((s) => ({ ...s, kind: "vtex" })),
    ...SHOPIFY_STORES.map((s) => ({ ...s, kind: "shopify" })),
  ];
  const matched = all.filter((s) => (s.keys || []).some((k) => n.includes(norm(k))));
  // Marca citada: lojas da marca + multi-marca. Sem marca: todas as fontes.
  if (matched.length) {
    const multi = all.filter((s) => s.multi);
    const seen = new Set();
    return [...matched, ...multi].filter((s) => !seen.has(s.host) && seen.add(s.host));
  }
  return all;
}

export async function GET(request) {
  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q || q.length < 2) return Response.json({ results: [] });

  const isCode = looksLikeCode(q);
  const variants = isCode ? [q, q.replace(/[- ]/g, "")] : queryVariants(q);
  const stores = pickStores(q);

  const jobs = [];
  for (const store of stores) {
    for (const v of variants) {
      jobs.push(store.kind === "vtex" ? searchVtex(store, v) : searchShopify(store, v));
    }
  }
  const settled = await Promise.allSettled(jobs);
  let results = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));

  // Relevância simples: termos da busca presentes no nome/marca/SKU.
  const terms = norm(q).split(" ").filter((w) => w.length > 2 && !GENERIC.has(w));
  const variantTerms = [...new Set(variants.flatMap((v) => norm(v).split(" ")))].filter((w) => w.length > 2 && !GENERIC.has(w));
  const NON_FOOTWEAR = ["camiseta", "cueca", "travesseiro", "meia", "bone", "boné", "calca", "calça", "bermuda", "short", "vestido", "blusa", "jaqueta", "mochila", "bolsa", "carteira", "perfume", "relogio", "relógio", "oculos", "óculos", "cueca samba"];
  const FOOTWEAR = ["tenis", "tênis", "sandalia", "sandália", "chinelo", "sapato", "bota", "sapatilha", "mule", "slide", "papete", "dunk", "jordan", "samba og", "gazelle", "campus", "force", "max", "gel", "990", "550"];
  const isFootwear = (r) => {
    const n = norm(r.name);
    if (NON_FOOTWEAR.some((w) => n.includes(norm(w))) && !terms.some((t) => NON_FOOTWEAR.includes(t))) return false;
    return true;
  };
  const score = (r) => {
    const hay = norm(`${r.name} ${r.brand} ${r.sku || ""}`);
    let s = terms.reduce((acc, t, idx) => acc + ((hay.includes(t) || hay.includes(SYNONYMS[t] || "\0")) ? idx === 0 ? 14 : Math.max(6 - idx * 2, 2) : 0), 0);
    s += variantTerms.filter((t) => hay.includes(t)).length;
    if (FOOTWEAR.some((w) => hay.includes(norm(w)))) s += 2;
    if (isCode && r.sku && codeKey(r.sku) === codeKey(q)) s += 100;
    if (isCode && norm(r.name).includes(norm(q))) s += 10;
    return s;
  };
  results = results
    .map((r) => ({ ...r, exact: isCode && !!r.sku && codeKey(r.sku) === codeKey(q), _s: score(r), _match: terms.some((t) => norm(`${r.name} ${r.brand}`).includes(t) || norm(`${r.name} ${r.brand}`).includes(SYNONYMS[t] || "\0")) || variantTerms.some((t) => norm(`${r.name} ${r.brand}`).includes(t)) }))
    .filter((r) => r.name && isFootwear(r) && (isCode || r._match || terms.length === 0));

  // Dedup por nome normalizado, mantendo o menor preço (e o selo de código exato).
  const byName = new Map();
  for (const r of results) {
    const key = norm(r.name);
    const prev = byName.get(key);
    if (!prev || r._s > prev._s || (r.price != null && (prev.price == null || r.price < prev.price))) {
      byName.set(key, { ...r, exact: r.exact || prev?.exact || false });
    } else if (r.exact && !prev.exact) {
      prev.exact = true;
      prev.sku = r.sku;
    }
  }
  results = [...byName.values()]
    .sort((a, b) => b._s - a._s || (a.price ?? Infinity) - (b.price ?? Infinity))
    .slice(0, 40)
    .map(({ _s, _match, ...r }) => r);

  return Response.json({ results, query: q, sources: stores.map((s) => s.name) });
}
