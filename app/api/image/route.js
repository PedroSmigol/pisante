// Proxy de imagem das fontes de busca (server-side).
// Motivo: parte dos CDNs bloqueia hotlink por Referer/anti-bot no navegador
// (ex.: secure-images.nike.com fecha a conexão), e o card ficava em branco.
// Só hosts das fontes conhecidas (allowlist) — não é proxy aberto.
const ALLOWED_SUFFIXES = [
  ".vteximg.com.br",
  ".shopify.com",
  ".adidas.com",
  ".adidas.com.cn",
  ".goat.com",
  ".stockx.com",
  ".nike.com",
  ".havaianas.com.br",
];
const ALLOWED_HOSTS = new Set([
  "cdn.shopify.com",
  "assets.adidas.com",
  "static1.adidas.com.cn",
  "image.goat.com",
  "images.stockx.com",
  "secure-images.nike.com",
  "static.nike.com",
]);
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const MAX_BYTES = 8 * 1024 * 1024;

function allowed(host) {
  const h = host.toLowerCase();
  return ALLOWED_HOSTS.has(h) || ALLOWED_SUFFIXES.some((s) => h.endsWith(s));
}

export async function GET(request) {
  const raw = new URL(request.url).searchParams.get("url");
  let target;
  try {
    target = new URL(raw || "");
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !allowed(target.hostname)) {
    return new Response("host not allowed", { status: 403 });
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const r = await fetch(target, {
      headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/png,image/jpeg,image/*" },
      signal: ctrl.signal,
      redirect: "follow",
      next: { revalidate: 86400 },
    });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) {
      return new Response("upstream image unavailable", { status: 502 });
    }
    const buf = await r.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return new Response("image too large", { status: 502 });
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("upstream image unavailable", { status: 502 });
  } finally {
    clearTimeout(t);
  }
}
