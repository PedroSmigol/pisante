// Busca de produtos em catálogos públicos (server-side, sem chave).
// Fontes testadas em 22/12/2026:
//  VTEX (API pública de catálogo) — lojas e marcas BR abaixo, todas responderam.
//  Shopify predictive search — Havaianas (pode responder 403 em alguns IPs; degrada).
// Não funcionam sem chave: GOAT (403 Cloudflare), StockX (403), Nike BR (403),
// Centauro/Netshoes (403), Melissa/Rider (Oracle Commerce, sem catálogo público),
// Ipanema/Grendha/Cartago/Zaxy/Arezzo/Schutz/Vans/Converse/Puma BR (sem API pública),
// TheSneakerDB (fora do ar), sneakersapi.dev (401, exige chave).
// Cada fonte degrada graciosamente: se uma cair, as outras respondem.
// Catálogo local embutido (app/lib/catalog.json, ~21,1 mil SKUs): datasets abertos
// CC0 (Nike/adidas global catalogue 2026, cotatenis, rimadas89 Nike/Puma,
// kaushiksuresh147) + sneakerspulse GOAT/StockX median prices (CC BY 4.0).
// Lojas intl Shopify (USD): suggest.json público, sem SKU — style code extraído
// do handle/foto quando aparece. Fan-out limitado + cache longo (risco 403 Shopify).
// Packet (pckt.sh): catálogo GOAT/StockX em cache via API, SOMENTE se a env
// PCKT_API_KEY existir no servidor (Vercel → Settings → Environment Variables).
// Sem a variável, nada muda. Cached search = 0,3 crédito/chamada (free: 500/mês);
// por isso só consulta p/ código de estilo ou marca/modelo global, com cache
// em memória (TTL 6h) e falha silenciosa. Chave nunca vai pro navegador.
import catalog from "../../lib/catalog.json";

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
  { name: "Skechers", host: "www.skechers.com.br", keys: ["skechers"] },
  { name: "Under Armour", host: "www.underarmour.com.br", keys: ["under armour", "ua "] },
  { name: "The North Face", host: "www.thenorthface.com.br", keys: ["north face", "tnf"] },
  { name: "Columbia", host: "www.columbiasportswear.com.br", keys: ["columbia"] },
  { name: "Redley", host: "www.redley.com.br", keys: ["redley"] },
  { name: "Crocs", host: "www.crocs.com.br", keys: ["crocs"] },
];

const SHOPIFY_STORES = [
  { name: "Havaianas", host: "www.havaianas.com.br", keys: ["havaianas", "chinelo"] },
];
// Internacionais (USD) — só consultadas p/ marcas/modelos globais ou código.
const INTL_STORES = [
  { name: "Kith", host: "kith.com" },
  { name: "Undefeated", host: "undefeated.com" },
  { name: "Sneaker Politics", host: "sneakerpolitics.com" },
  { name: "Extra Butter", host: "extrabutterny.com" },
  { name: "Concepts", host: "cncpts.com" },
  { name: "Shoe Palace", host: "www.shoepalace.com" },
  { name: "A Ma Maniére", host: "www.a-ma-maniere.com" },
  { name: "Union LA", host: "store.unionlosangeles.com" },
];
const INTL_TERMS = ["nike","jordan","adidas","puma","dunk","samba","gazelle","campus","suede","yeezy","air force","air max","blazer","new balance","asics","vans","converse","reebok","retro","og"];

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

// Imagens: secure-images.nike.com (5,4 mil itens do catálogo) fecha a conexão
// (anti-bot) — tratar como sem foto e preencher de outra fonte pelo SKU.
// As demais vão pelo proxy /api/image (allowlist) pra não depender de hotlink.
const BROKEN_IMAGE_HOSTS = new Set(["secure-images.nike.com", "images.nike.com"]);
function usableImage(url) {
  if (!url || typeof url !== "string") return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || BROKEN_IMAGE_HOSTS.has(u.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}
const proxiedImage = (url) => (url ? `/api/image?url=${encodeURIComponent(url)}` : null);

async function fetchJson(url, ms = 7000, revalidate = 300) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: ctrl.signal,
      next: { revalidate },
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

const SKU_IN_TEXT = /\b([a-z]{2}\d{4}[-_]\d{3}|[a-z]{1,3}\d{4,6})\b/i;
function guessBrand(title) {
  const t = norm(title);
  if (t.includes("jordan")) return "Jordan";
  if (t.includes("nike") || t.includes("dunk") || t.includes("air force") || t.includes("air max")) return "Nike";
  if (t.includes("adidas") || t.includes("samba") || t.includes("gazelle") || t.includes("yeezy")) return "adidas";
  if (t.includes("puma")) return "Puma";
  if (t.includes("new balance")) return "New Balance";
  if (t.includes("asics")) return "Asics";
  if (t.includes("vans")) return "Vans";
  if (t.includes("converse")) return "Converse";
  return "";
}
async function searchShopify(store, q) {
  const url = `https://${store.host}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=10&resources[options][unavailable_products]=last`;
  const data = await fetchJson(url, 7000, store.intl ? 3600 : 300);
  const products = data?.resources?.results?.products;
  if (!Array.isArray(products)) return [];
  return products.map((p) => {
    const img = p.image || p.featured_image?.url || null;
    const skuMatch = `${p.url || ""} ${img || ""}`.match(SKU_IN_TEXT);
    const price = p.price ? parseFloat(p.price) : null;
    return {
      id: `${store.host}:${p.id}`,
      name: p.title,
      brand: store.intl ? guessBrand(p.title) : store.name,
      image: img,
      price: store.intl ? null : price,
      priceUsd: store.intl ? price : null,
      store: store.name,
      url: `https://${store.host}${p.url}`,
      sku: skuMatch ? skuMatch[1].replace("_", "-").toUpperCase() : null,
      sizes: [],
    };
  });
}

// Catálogo local: busca por nome/marca/SKU nos ~21,1 mil itens embutidos.
function searchCatalog(q, variants, isCode) {
  const terms = [...new Set(variants.flatMap((v) => norm(v).split(" ")))].filter((w) => w.length > 1 && !GENERIC.has(w));
  const qk = codeKey(q);
  const hits = [];
  for (const item of catalog) {
    const hay = norm(`${item.n} ${item.b}`);
    let score = 0;
    if (isCode) {
      if (codeKey(item.s) === qk) score = 100;
      else if (codeKey(item.s).startsWith(qk) && qk.length >= 5) score = 40;
      else continue;
    } else {
      if (!terms.length) continue;
      const matched = terms.filter((t) => hay.includes(t) || hay.includes(SYNONYMS[t] || "\0"));
      if (!matched.length) continue;
      score = matched.length * 10 + (matched.length === terms.length ? 15 : 0);
      if (hay.startsWith(terms[0])) score += 5;
    }
    hits.push({
      id: `catalogo:${item.s}`,
      name: item.n,
      brand: item.b === "Sneaker" ? "" : item.b,
      image: item.i || null,
      price: null,
      priceUsd: item.u ?? null,
      store: "Catálogo PISANTE",
      url: null,
      sku: item.s,
      sizes: [],
      _cat: score,
    });
  }
  return hits.sort((a, b) => (b._cat + (usableImage(b.image) ? 25 : 0)) - (a._cat + (usableImage(a.image) ? 25 : 0))).slice(0, 30);
}

// --- Packet (GOAT/StockX em cache) -----------------------------------------
const packetCache = new Map(); // query normalizada -> { at, results }
const PACKET_TTL = 6 * 60 * 60 * 1000;

async function searchPacketSource(source, q) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const url = `https://api.pckt.sh/v1/catalog/${source}/search?query=${encodeURIComponent(q)}&page=1`;
    const r = await fetch(url, {
      headers: {
        Authorization: `Bearer ${process.env.PCKT_API_KEY}`,
        Accept: "application/json",
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!r.ok) return [];
    const data = await r.json();
    const items = Array.isArray(data?.response) ? data.response : [];
    return items
      .filter((p) => p && p.title && (!p.product_type || p.product_type === "sneakers"))
      .slice(0, 15)
      .map((p) => ({
        id: `packet-${source}:${p.id ?? p.slug}`,
        name: p.title,
        brand: p.brand || "",
        image: p.image || p.image_url || null,
        price: null,
        priceUsd: p.lowest_ask > 0 ? p.lowest_ask : null,
        store: source === "goat" ? "GOAT (via Packet)" : "StockX (via Packet)",
        url: p.link || null,
        sku: p.sku ? String(p.sku).trim().replace(/\s+/g, "-").toUpperCase() : null,
        sizes: [],
        _packet: true,
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function searchPacket(q) {
  if (!process.env.PCKT_API_KEY) return [];
  const key = norm(q);
  const hit = packetCache.get(key);
  if (hit && Date.now() - hit.at < PACKET_TTL) return hit.results;
  // Sequencial: plano free do Packet limita a 1 req/s.
  const goat = await searchPacketSource("goat", q);
  const stockx = await searchPacketSource("stockx", q);
  const results = [...goat, ...stockx];
  if (results.length) {
    if (packetCache.size > 200) packetCache.clear();
    packetCache.set(key, { at: Date.now(), results });
  }
  return results;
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

  // Internacionais: 1 variante, em lotes de 4 (evita rajada na Shopify).
  const nq = norm(q);
  const useIntl = isCode || INTL_TERMS.some((t) => nq.includes(t));
  if (useIntl) {
    for (let i = 0; i < INTL_STORES.length; i += 4) {
      const batch = INTL_STORES.slice(i, i + 4).map((st) => searchShopify({ ...st, intl: true }, variants[0]));
      const done = await Promise.allSettled(batch);
      results.push(...done.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
    }
  }
  // Catálogo local embutido (retros/modelos fora das lojas).
  results.push(...searchCatalog(q, variants, isCode));

  // Packet GOAT/StockX (se PCKT_API_KEY configurada): só código ou global,
  // pra não gastar crédito free em busca de marca brasileira.
  const usePacket = !!process.env.PCKT_API_KEY && useIntl;
  if (usePacket) {
    results.push(...(await searchPacket(variants[variants.length - 1] || q)));
  }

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
    if (r._cat) s += Math.min(r._cat, 30) / 3 - (isCode ? 0 : 9); // loja c/ preço BRL rankeia acima do catálogo
    if (r._packet) s += 6; // foto padronizada + preço de revenda GOAT/StockX
    s += usableImage(r.image) ? 10 : -14; // card com foto primeiro; sem foto não domina a busca
    return s;
  };
  results = results
    .map((r) => ({ ...r, exact: isCode && !!r.sku && codeKey(r.sku) === codeKey(q), _s: score(r), _match: terms.some((t) => norm(`${r.name} ${r.brand}`).includes(t) || norm(`${r.name} ${r.brand}`).includes(SYNONYMS[t] || "\0")) || variantTerms.some((t) => norm(`${r.name} ${r.brand}`).includes(t)) }))
    .filter((r) => r.name && isFootwear(r) && (isCode || r._match || terms.length === 0));

  // Limpa imagem quebrada e preenche foto faltante de outra fonte com mesmo SKU.
  const imageBySku = new Map();
  for (const r of results) {
    r.image = usableImage(r.image);
    const k = r.sku ? codeKey(r.sku) : "";
    if (k && r.image && !imageBySku.has(k)) imageBySku.set(k, r.image);
  }
  for (const r of results) {
    if (!r.image && r.sku) r.image = imageBySku.get(codeKey(r.sku)) || null;
  }

  // Dedup por nome normalizado, mantendo o menor preço (e o selo de código exato).
  const byName = new Map();
  for (const r of results) {
    const key = norm(r.name);
    const prev = byName.get(key);
    if (!prev || r._s > prev._s || (r.price != null && (prev.price == null || r.price < prev.price))) {
      byName.set(key, { ...r, exact: r.exact || prev?.exact || false, image: r.image || prev?.image || null, priceUsd: r.priceUsd ?? prev?.priceUsd ?? null, sku: r.sku || prev?.sku || null });
    } else if (r.exact && !prev.exact) {
      prev.exact = true;
      prev.sku = r.sku;
    }
  }
  results = [...byName.values()]
    .sort((a, b) => b._s - a._s || (a.price ?? Infinity) - (b.price ?? Infinity))
    .slice(0, 40)
    .map(({ _s, _match, _cat, _packet, ...r }) => ({ ...r, image: proxiedImage(r.image) }));

  return Response.json({ results, query: q, sources: [...stores.map((s) => s.name), ...(useIntl ? INTL_STORES.map((s) => s.name) : []), "Catálogo PISANTE", ...(usePacket ? ["GOAT (via Packet)", "StockX (via Packet)"] : [])] });
}
