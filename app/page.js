"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const SECTIONS = [
  { id: "tenho", label: "Tenho" },
  { id: "quero", label: "Quero" },
  { id: "ja-tive", label: "Já tive" },
];

// Parede de propagandas icônicas da intro (imagens locais em public/ads/)
const ADS = [
  { brand: "Air Jordan", line: "Has Landed", year: "1985", img: "/ads/air-jordan-1985.jpg" },
  { brand: "Nike", line: "Just Do It", year: "1988", img: "/ads/nike-just-do-it-1988.jpg" },
  { brand: "adidas", line: "Run-DMC", year: "1986", img: "/ads/adidas-run-dmc-1986.jpg" },
  { brand: "Puma", line: "Clyde", year: "1973", img: "/ads/puma-clyde.jpg" },
  { brand: "Vans", line: "Off The Wall", year: "1977", img: "/ads/vans-off-the-wall.jpg" },
  { brand: "New Balance", line: "990", year: "1982", img: "/ads/new-balance-990.jpg" },
  { brand: "Converse", line: "Chuck Taylor", year: "1952", img: "/ads/converse-chuck-taylor.jpg" },
  { brand: "Reebok", line: "Pump it up", year: "1989", img: "/ads/reebok-pump-1989.jpg" },
];

const SILHOUETTES = ["Dunk","Air Force","Air Max","Jordan","Cortez","Samba","Gazelle","Campus","Old Skool","Authentic","Chuck","990","550","530","Gel","Clyde","Suede","RS-X","Chinelo","Sandália","Sandalia"];
function silhouetteOf(name="") {
  const n = name.toLowerCase();
  return SILHOUETTES.find((x) => n.includes(x.toLowerCase())) || null;
}

const brl = (v) =>
  v == null || isNaN(v)
    ? null
    : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}


// Foto do produto com fallback: se a imagem falhar (CDN bloqueando, 404),
// mostra placeholder com a marca em vez de card em branco/shimmer eterno.
function ProductImage({ src, name, brand }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setFailed(false); setLoaded(false); }, [src]);
  const displaySrc = src && /^https:\/\//.test(src) ? `/api/image?url=${encodeURIComponent(src)}` : src;
  if (!src || failed) {
    return (
      <span className="noimg" aria-label={name}>
        <span className="noimg-icon">👟</span>
        {brand && <span className="noimg-brand">{brand}</span>}
      </span>
    );
  }
  return (
    <img
      src={displaySrc}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={loaded ? "loaded" : ""}
      ref={(el) => { if (el && el.complete && el.naturalWidth > 0) setLoaded(true); }}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
}

export default function Page() {
  const [screen, setScreen] = useState("home"); // home | busca | closet
  const [theme, setTheme] = useState("sistema");
  const [user, setUser] = useState(null); // email
  const [items, setItems] = useState([]);
  const [sheet, setSheet] = useState(null); // {type, ...}
  const [toast, setToast] = useState("");

  // busca
  const [mode, setMode] = useState("nome"); // nome | codigo
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const searchTimer = useRef(null);

  // closet
  const [tab, setTab] = useState("tenho");
  const [sort, setSort] = useState("recentes");
  const [brandFilter, setBrandFilter] = useState("");
  const [showStats, setShowStats] = useState(false);

  const collectionKey = user ? `pisante:colecao:${user}` : "pisante:colecao:visitante";

  useEffect(() => {
    setTheme(load("pisante:tema", "sistema"));
    setUser(load("pisante:usuario", null));
  }, []);

  useEffect(() => {
    setItems(load(collectionKey, []));
  }, [collectionKey]);

  useEffect(() => {
    const apply = () => {
      const dark =
        theme === "escuro" ||
        (theme === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    save("pisante:tema", theme);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  function persist(next) {
    setItems(next);
    save(collectionKey, next);
  }
  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  }

  function runSearch(q) {
    clearTimeout(searchTimer.current);
    if (!q || q.trim().length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }
    setSearching(true);
    searchTimer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
        const data = await r.json();
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
        setSearched(true);
      }
    }, 350);
  }

  function addItem(product, section, size, price, extra = {}) {
    const item = {
      id: crypto.randomUUID(),
      name: product.name,
      brand: product.brand || "",
      image: extra.image || product.image || null,
      store: product.store || "",
      url: product.url || "",
      sku: product.sku || "",
      section,
      size: size || "",
      price: price === "" || price == null ? product.price ?? null : Number(price),
      year: extra.year || new Date().getFullYear(),
      date: extra.date || "",
      condition: extra.condition || "",
      notes: extra.notes || "",
      addedAt: Date.now(),
    };
    persist([item, ...items]);
    setSheet(null);
    setTab(section);
    setScreen("closet");
    flash(`Adicionado em "${SECTIONS.find((s) => s.id === section).label}"`);
  }

  function updateItem(id, patch) {
    persist(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }
  function removeItem(id) {
    persist(items.filter((i) => i.id !== id));
    setSheet(null);
    flash("Removido do closet");
  }

  async function shareText(title, lines) {
    const text = [title, "", ...lines, "", "— PISANTE · Seu closet, sua história"].join("\n");
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      flash("Texto copiado — cola onde quiser compartilhar");
    } catch {
      flash("Não consegui copiar neste navegador");
    }
  }

  async function refreshWishlist() {
    flash("Atualizando preços da wishlist…");
    let changed = 0;
    const next = [...items];
    for (const i of next.filter((x) => x.section === "quero")) {
      try {
        const q = i.sku || i.name;
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await r.json();
        const hit = (data.results || []).find((x) => x.price != null);
        if (hit && hit.price !== i.price) { i.price = hit.price; changed++; }
      } catch {}
    }
    persist(next);
    flash(changed ? `${changed} preço(s) atualizado(s)` : "Preços já estavam atualizados");
  }

  const visible = useMemo(() => {
    const list = items.filter((i) => i.section === tab && (!brandFilter || (i.brand || "") === brandFilter));
    const by = {
      recentes: (a, b) => b.addedAt - a.addedAt,
      marca: (a, b) => (a.brand || a.name).localeCompare(b.brand || b.name),
      "preco-desc": (a, b) => (b.price ?? -1) - (a.price ?? -1),
      "preco-asc": (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
      nome: (a, b) => a.name.localeCompare(b.name),
    };
    return [...list].sort(by[sort] || by.recentes);
  }, [items, tab, sort, brandFilter]);

  const stats = useMemo(() => {
    const count = (fn) => {
      const m = new Map();
      items.forEach((i) => {
        const k = fn(i);
        if (k) m.set(k, (m.get(k) || 0) + 1);
      });
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const brands = count((i) => i.brand || i.name.split(" ")[0]);
    const silhouettes = count((i) => silhouetteOf(i.name));
    const sizes = count((i) => i.size);
    const years = new Map();
    items.forEach((i) => {
      if (i.price != null && i.year) {
        const y = years.get(i.year) || { total: 0, n: 0 };
        y.total += i.price; y.n += 1; years.set(i.year, y);
      }
    });
    const total = items.reduce((s, i) => s + (i.price || 0), 0);
    return { brands, silhouettes, sizes, years: [...years.entries()].sort(), total };
  }, [items]);

  if (screen === "home") {
    return (
      <main className="hero">
        <div className="adwall" aria-hidden>
          {ADS.map((ad, i) => (
            <figure key={ad.brand} className="ad" style={{ animationDelay: `${i * 90}ms` }}>
              <img src={ad.img} alt="" loading="eager" fetchPriority={i < 4 ? "high" : "auto"} />
              <figcaption>
                {ad.brand} · {ad.line} · {ad.year}
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="hero-shade" aria-hidden />
        <div className="hero-inner">
          <h1 className="logo">
            PISANTE<span className="dot">.</span>
          </h1>
          <p className="tagline">Seu closet, sua história</p>
          <div className="hero-menu">
            <button className="hero-btn primary" onClick={() => setScreen("busca")}>
              Busca
            </button>
            <button className="hero-btn" onClick={() => setScreen("closet")}>
              Meu closet
            </button>
          </div>
          <p className="hero-login">
            {user ? (
              <>
                Logado como <b>{user}</b> ·{" "}
                <button
                  onClick={() => {
                    setUser(null);
                    save("pisante:usuario", null);
                  }}
                >
                  sair
                </button>
              </>
            ) : (
              <>
                Já tem conta?{" "}
                <button onClick={() => setSheet({ type: "login" })}>Entrar</button>
                {" · "}
                <button onClick={() => setSheet({ type: "login", novo: true })}>
                  Criar conta
                </button>
              </>
            )}
          </p>
        </div>
        {sheet?.type === "login" && (
          <LoginSheet
            novo={sheet.novo}
            onClose={() => setSheet(null)}
            onDone={(email) => {
              setUser(email);
              save("pisante:usuario", email);
              setSheet(null);
              flash(`Bem-vindo, ${email}`);
            }}
          />
        )}
        {toast && <Toast msg={toast} />}
      </main>
    );
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <button className="brand" onClick={() => setScreen("home")} title="Voltar ao menu inicial">
            PISANTE<span className="dot">.</span>
          </button>
          <nav className="nav">
            <button className={screen === "busca" ? "on" : ""} onClick={() => setScreen("busca")}>
              Busca
            </button>
            <button className={screen === "closet" ? "on" : ""} onClick={() => setScreen("closet")}>
              Meu closet
            </button>
            <button
              className="icon-btn gear-btn"
              title="Opções"
              aria-label="Opções"
              onClick={() => setSheet({ type: "opcoes" })}
            >
              <svg className="gear-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.42.48.42h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"
                />
              </svg>
            </button>
          </nav>
        </div>
      </header>

      <main className="wrap">
        {screen === "busca" && (
          <>
            <h2 className="section">Buscar pisante</h2>
            <p className="sub">
              Sugestões ao vivo de lojas brasileiras — tênis, sandálias e chinelos.
            </p>
            <div className="searchbar">
              <input
                value={query}
                autoFocus
                placeholder={
                  mode === "nome"
                    ? "Ex.: dunk low panda, sandália kenner, chinelo…"
                    : "Ex.: DD1391-100 ou código da etiqueta"
                }
                onChange={(e) => {
                  setQuery(e.target.value);
                  runSearch(e.target.value);
                }}
              />
              <button
                className="icon-btn"
                style={{ width: 52, height: "auto", borderRadius: 16, fontSize: 20 }}
                title="Ler código de barras / etiqueta"
                onClick={() => setSheet({ type: "scan" })}
              >
                📷
              </button>
            </div>
            <div className="mode-row">
              <button
                className={`chip-btn ${mode === "nome" ? "on" : ""}`}
                onClick={() => setMode("nome")}
              >
                Nome
              </button>
              <button
                className={`chip-btn ${mode === "codigo" ? "on" : ""}`}
                onClick={() => setMode("codigo")}
              >
                Código de estilo (SKU)
              </button>
              <span className="hint">
                {searching ? <span className="dots">Buscando</span> : "Lojas BR + internacionais + catálogo de 21 mil modelos · português ou código"}
              </span>
            </div>

            {searched && !searching && results.length === 0 && (
              <div className="empty">
                Nada encontrado para “{query}”. Tenta outro nome, o código de estilo, ou adiciona
                manualmente no Meu closet.
              </div>
            )}

            <div className="grid">
              {results.map((r, idx) => (
                <article className="card" key={r.id} style={{ animationDelay: `${Math.min(idx, 10) * 40}ms` }}>
                  <div className="ph">
                    <ProductImage src={r.image} name={r.name} brand={r.brand} />
                  </div>
                  <div className="body">
                    <div className="name">{r.name}</div>
                    <div className="meta">
                      {[r.brand, r.store].filter(Boolean).join(" · ")}{" "}
                      {r.sku && <span className="sku-chip">SKU {r.sku}</span>}{" "}
                      {r.exact && <span className="exact-badge">Código exato</span>}
                    </div>
                    <div className="price">{brl(r.price) || "Preço na loja"}{r.priceUsd != null && <span className="price-usd">US$ {r.priceUsd}</span>}</div>
                    <div className="actions">
                      <button className="mini red" onClick={() => setSheet({ type: "add", product: r })}>
                        + Adicionar
                      </button>
                      {r.url && (
                        <a className="mini" href={r.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                          Ver na loja ↗
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {screen === "closet" && (
          <>
            <h2 className="section">Meu closet</h2>
            <p className="sub">
              {user
                ? `Coleção de ${user}, salva neste navegador.`
                : "Você está como visitante — crie uma conta para separar sua coleção."}
            </p>
            <div className="tabs">
              {SECTIONS.map((s) => (
                <button key={s.id} className={tab === s.id ? "on" : ""} onClick={() => setTab(s.id)}>
                  {s.label}
                  <span className="count">{items.filter((i) => i.section === s.id).length}</span>
                </button>
              ))}
            </div>
            <div className="toolbar">
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
                <option value="recentes">Mais recentes</option>
                <option value="marca">Marca</option>
                <option value="nome">Nome</option>
                <option value="preco-desc">Maior preço</option>
                <option value="preco-asc">Menor preço</option>
              </select>
              <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} aria-label="Filtrar por marca">
                <option value="">Todas as marcas</option>
                {[...new Set(items.map((i) => i.brand).filter(Boolean))].sort().map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <button className="chip-btn" onClick={() => setSheet({ type: "manual" })}>
                + Adicionar manual
              </button>
              {tab === "quero" && visible.length > 0 && (
                <button className="chip-btn" onClick={refreshWishlist}>Atualizar preços</button>
              )}
              <button className="chip-btn" onClick={() => setShowStats(!showStats)}>
                Estatísticas
              </button>
              <button className="chip-btn" onClick={() => setSheet({ type: "share", items: visible, title: SECTIONS.find((s) => s.id === tab).label })}>
                Compartilhar
              </button>
            </div>

            {showStats && (
              <div className="stats">
                <div className="stat">
                  <h3>Resumo</h3>
                  <div className="big">{items.length} pares</div>
                  <div className="meta" style={{ color: "var(--muted)", fontSize: 13 }}>
                    Valor somado: {brl(stats.total) || "R$ 0"}
                  </div>
                </div>
                <div className="stat">
                  <h3>Marca favorita</h3>
                  <div className="big">{stats.brands[0]?.[0] || "—"}</div>
                  {stats.brands.slice(0, 4).map(([k, v]) => (
                    <div className="bar-row" key={k}>
                      <span>{k}</span>
                      <span className="bar"><i style={{ width: `${(v / (stats.brands[0]?.[1] || 1)) * 100}%` }} /></span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="stat">
                  <h3>Silhueta mais comum</h3>
                  <div className="big">{stats.silhouettes[0]?.[0] || "—"}</div>
                  {stats.silhouettes.slice(0, 4).map(([k, v]) => (
                    <div className="bar-row" key={k}>
                      <span>{k}</span>
                      <span className="bar"><i style={{ width: `${(v / (stats.silhouettes[0]?.[1] || 1)) * 100}%` }} /></span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="stat">
                  <h3>Tamanhos</h3>
                  {stats.sizes.length === 0 && <div className="hint">Sem tamanhos registrados.</div>}
                  {stats.sizes.slice(0, 5).map(([k, v]) => (
                    <div className="bar-row" key={k}>
                      <span>BR {k}</span>
                      <span className="bar"><i style={{ width: `${(v / (stats.sizes[0]?.[1] || 1)) * 100}%` }} /></span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="stat">
                  <h3>Gasto por ano</h3>
                  {stats.years.length === 0 && <div className="hint">Sem preços registrados.</div>}
                  {stats.years.map(([y, v]) => (
                    <div className="bar-row" key={y} style={{ gridTemplateColumns: "52px 1fr auto" }}>
                      <span>{y}</span>
                      <span className="bar">
                        <i style={{ width: `${(v.total / Math.max(...stats.years.map(([, x]) => x.total), 1)) * 100}%` }} />
                      </span>
                      <span>{brl(v.total)} · média {brl(v.total / v.n)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {visible.length === 0 ? (
              <div className="empty">
                Nada em “{SECTIONS.find((s) => s.id === tab).label}” ainda.
                <br />
                <button className="mini red" style={{ marginTop: 14 }} onClick={() => setScreen("busca")}>
                  Buscar um pisante
                </button>
              </div>
            ) : (
              <div className="grid">
                {visible.map((i, idx) => (
                  <article className="card" key={i.id} style={{ animationDelay: `${Math.min(idx, 10) * 40}ms` }}>
                    <div className="ph">
                      <ProductImage src={i.image} name={i.name} brand={i.brand} />
                    </div>
                    <div className="body">
                      <div className="name">{i.name}</div>
                      <div className="meta">
                        {[i.brand, i.size && `tam. BR ${i.size}`, i.condition, i.sku && `SKU ${i.sku}`, i.store]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {i.notes && <div className="meta">{i.notes}</div>}
                      <div className="price">{brl(i.price) || ""}</div>
                      <div className="actions">
                        <button className="mini" onClick={() => setSheet({ type: "edit", item: i })}>
                          Editar
                        </button>
                        {SECTIONS.filter((s) => s.id !== i.section).map((s) => (
                          <button
                            key={s.id}
                            className="mini"
                            onClick={() => {
                              updateItem(i.id, { section: s.id });
                              flash(`Movido para "${s.label}"`);
                            }}
                          >
                            → {s.label}
                          </button>
                        ))}
                        <button className="mini" onClick={() => setSheet({ type: "share", items: [i], title: i.name })}>
                          Compartilhar
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="app">
        <b>PISANTE.</b> Seu closet, sua história
        <div className="hint" style={{ marginTop: 4 }}>
          Catálogo: datasets abertos CC0/CC BY (sneakerspulse) · preços US$ são referência
        </div>
      </footer>

      {sheet?.type === "add" && (
        <AddSheet product={sheet.product} onClose={() => setSheet(null)} onAdd={addItem} />
      )}
      {sheet?.type === "manual" && (
        <AddSheet product={{ name: "", brand: "", price: null }} manual onClose={() => setSheet(null)} onAdd={addItem} />
      )}
      {sheet?.type === "edit" && (
        <EditSheet
          item={sheet.item}
          onClose={() => setSheet(null)}
          onSave={(patch) => {
            updateItem(sheet.item.id, patch);
            setSheet(null);
            flash("Salvo");
          }}
          onRemove={() => removeItem(sheet.item.id)}
        />
      )}
      {sheet?.type === "opcoes" && (
        <div className="overlay" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn close" onClick={() => setSheet(null)}>✕</button>
            <h3>Opções</h3>
            <div className="field">
              <label>Tema</label>
              <div className="seg">
                {[
                  ["claro", "Claro"],
                  ["escuro", "Escuro"],
                  ["sistema", "Sistema"],
                ].map(([v, l]) => (
                  <button key={v} className={theme === v ? "on" : ""} onClick={() => setTheme(v)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Conta</label>
              {user ? (
                <button
                  className="btn ghost"
                  onClick={() => {
                    setUser(null);
                    save("pisante:usuario", null);
                    setSheet(null);
                  }}
                >
                  Sair ({user})
                </button>
              ) : (
                <button className="btn ghost" onClick={() => setSheet({ type: "login" })}>
                  Entrar / criar conta
                </button>
              )}
            </div>
            <GoogleLink user={user} flash={flash} />
            <button className="btn ghost" onClick={() => { setSheet(null); setScreen("home"); }}>
              Voltar ao menu inicial
            </button>
            <p className="hint" style={{ marginTop: 18, textAlign: "center" }}>
              <b>PISANTE.</b> Seu closet, sua história
            </p>
          </div>
        </div>
      )}
      {sheet?.type === "login" && (
        <LoginSheet
          novo={sheet.novo}
          onClose={() => setSheet(null)}
          onDone={(email) => {
            setUser(email);
            save("pisante:usuario", email);
            setSheet(null);
            flash(`Bem-vindo, ${email}`);
          }}
        />
      )}
      {sheet?.type === "share" && (
        <ShareSheet title={sheet.title} items={sheet.items} allItems={items} onClose={() => setSheet(null)} flash={flash} />
      )}
      {sheet?.type === "scan" && (
        <ScanSheet
          onClose={() => setSheet(null)}
          onCode={(code) => {
            setSheet(null);
            setMode("codigo");
            setQuery(code);
            runSearch(code);
          }}
        />
      )}
      {toast && <Toast msg={toast} />}
    </>
  );
}

function Toast({ msg }) {
  return (
    <div
      style={{
        position: "fixed", left: "50%", bottom: 26, transform: "translateX(-50%)", zIndex: 80,
        background: "var(--text)", color: "var(--bg)", padding: "12px 20px", borderRadius: 999,
        fontWeight: 700, fontSize: 14, boxShadow: "var(--shadow)", animation: "rise .3s ease both",
        maxWidth: "92vw", textAlign: "center",
      }}
    >
      {msg}
    </div>
  );
}

function AddSheet({ product, manual, onClose, onAdd }) {
  const [name, setName] = useState(product.name || "");
  const [brand, setBrand] = useState(product.brand || "");
  const [section, setSection] = useState("tenho");
  const [size, setSize] = useState(product.sizes?.[0] || "");
  const [price, setPrice] = useState(product.price ?? "");
  const [condition, setCondition] = useState("");
  const [date, setDate] = useState("");
  const [photo, setPhoto] = useState(null);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose}>✕</button>
        <h3>{manual ? "Adicionar manualmente" : "Adicionar ao closet"}</h3>
        {manual ? (
          <>
            <div className="field">
              <label>Nome</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nike Dunk Low Panda" />
            </div>
            <div className="field">
              <label>Marca</label>
              <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Ex.: Nike" />
            </div>
          </>
        ) : (
          <p className="sub" style={{ marginTop: 6 }}>{product.name}</p>
        )}
        <div className="field">
          <label>Seção</label>
          <div className="seg">
            {SECTIONS.map((s) => (
              <button key={s.id} className={section === s.id ? "on" : ""} onClick={() => setSection(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row2">
          <div className="field">
            <label>Tamanho BR</label>
            {product.sizes?.length ? (
              <select value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="">—</option>
                {product.sizes.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            ) : (
              <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="42" inputMode="decimal" />
            )}
          </div>
          <div className="field">
            <label>Preço (R$)</label>
            <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" inputMode="decimal" />
          </div>
        </div>
        <div className="row2">
          <div className="field">
            <label>Condição</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">—</option><option>Novo</option><option>Seminovo</option><option>Usado</option><option>Deadstock</option>
            </select>
          </div>
          <div className="field">
            <label>Data</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        {manual && (
          <div className="field">
            <label>Foto própria</label>
            <input type="file" accept="image/*" onChange={(e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const rd = new FileReader(); rd.onload = () => setPhoto(rd.result); rd.readAsDataURL(f);
            }} />
            {photo && <img src={photo} alt="" style={{ width: 90, height: 90, objectFit: "contain", background: "#fff", borderRadius: 12, marginTop: 8 }} />}
          </div>
        )}
        <button
          className="btn"
          disabled={manual && !name.trim()}
          onClick={() =>
            onAdd(
              { ...product, name: name.trim() || product.name, brand: brand.trim() || product.brand },
              section,
              size,
              price === "" ? "" : String(price).replace(",", "."),
              { condition, date, year: date ? Number(date.slice(0, 4)) : undefined, image: photo || undefined }
            )
          }
        >
          Adicionar
        </button>
      </div>
    </div>
  );
}

function EditSheet({ item, onClose, onSave, onRemove }) {
  const [form, setForm] = useState({
    name: item.name, brand: item.brand || "", size: item.size || "",
    price: item.price ?? "", year: item.year || "", notes: item.notes || "", section: item.section,
    condition: item.condition || "", date: item.date || "",
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose}>✕</button>
        <h3>Editar par</h3>
        <div className="field"><label>Nome</label><input value={form.name} onChange={set("name")} /></div>
        <div className="row2">
          <div className="field"><label>Marca</label><input value={form.brand} onChange={set("brand")} /></div>
          <div className="field"><label>Tamanho BR</label><input value={form.size} onChange={set("size")} /></div>
        </div>
        <div className="row2">
          <div className="field"><label>Preço (R$)</label><input value={form.price} onChange={set("price")} inputMode="decimal" /></div>
          <div className="field"><label>Ano</label><input value={form.year} onChange={set("year")} inputMode="numeric" /></div>
        </div>
        <div className="field">
          <label>Seção</label>
          <div className="seg">
            {SECTIONS.map((s) => (
              <button key={s.id} className={form.section === s.id ? "on" : ""} onClick={() => setForm({ ...form, section: s.id })}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row2">
          <div className="field">
            <label>Condição</label>
            <select value={form.condition} onChange={set("condition")}>
              <option value="">—</option><option>Novo</option><option>Seminovo</option><option>Usado</option><option>Deadstock</option>
            </select>
          </div>
          <div className="field"><label>Data</label><input type="date" value={form.date} onChange={set("date")} /></div>
        </div>
        <div className="field"><label>Notas</label><textarea rows={2} value={form.notes} onChange={set("notes")} /></div>
        <button
          className="btn"
          onClick={() =>
            onSave({
              ...form,
              price: form.price === "" ? null : Number(String(form.price).replace(",", ".")),
              year: form.year === "" ? null : Number(form.year),
            })
          }
        >
          Salvar
        </button>
        <button className="btn ghost" onClick={onRemove}>Remover do closet</button>
      </div>
    </div>
  );
}

function LoginSheet({ novo, onClose, onDone }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isNew, setIsNew] = useState(!!novo);

  async function submit() {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return setError("E-mail inválido.");
    if (password.length < 6) return setError("A senha precisa de pelo menos 6 caracteres.");
    const users = load("pisante:contas", {});
    const hash = await sha256(`${e}:${password}`);
    if (isNew) {
      if (users[e]) return setError("Essa conta já existe — tenta entrar.");
      users[e] = hash;
      save("pisante:contas", users);
      onDone(e);
    } else {
      if (!users[e]) return setError("Conta não encontrada neste navegador. Cria uma conta.");
      if (users[e] !== hash) return setError("Senha incorreta.");
      onDone(e);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose}>✕</button>
        <h3>{isNew ? "Criar conta" : "Entrar"}</h3>
        <p className="sub" style={{ marginTop: 6 }}>
          Sua coleção fica salva neste navegador, separada por conta.
        </p>
        <div className="field">
          <label>E-mail</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <label>Senha</label>
          <input
            type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={isNew ? "new-password" : "current-password"}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        {error && <p className="err">{error}</p>}
        <button className="btn" onClick={submit}>{isNew ? "Criar conta" : "Entrar"}</button>
        <button className="btn ghost" onClick={() => { setIsNew(!isNew); setError(""); }}>
          {isNew ? "Já tenho conta" : "Ainda não tenho conta"}
        </button>
      </div>
    </div>
  );
}

function ScanSheet({ onClose, onCode }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => {
    let stream;
    let raf;
    let stopped = false;
    (async () => {
      if (!("BarcodeDetector" in window)) {
        setError("Este navegador não lê código de barras pela câmera. Digita o código da etiqueta abaixo.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const detector = new window.BarcodeDetector();
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes?.[0]?.rawValue) {
              onCode(codes[0].rawValue);
              return;
            }
          } catch {}
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setError("Não consegui abrir a câmera. Digita o código da etiqueta abaixo.");
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose}>✕</button>
        <h3>Ler etiqueta / código de barras</h3>
        <p className="sub" style={{ marginTop: 6 }}>
          Aponta a câmera pro código de barras da caixa.
        </p>
        {!error && (
          <div className="scan-wrap">
            <video ref={videoRef} playsInline muted />
            <div className="scan-line" />
          </div>
        )}
        {error && <p className="err">{error}</p>}
        <div className="field">
          <label>Ou digita o código</label>
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Ex.: DD1391-100"
            onKeyDown={(e) => e.key === "Enter" && manual.trim() && onCode(manual.trim())}
          />
        </div>
        <button className="btn" disabled={!manual.trim()} onClick={() => onCode(manual.trim())}>
          Buscar código
        </button>
      </div>
    </div>
  );
}

function ShareSheet({ title, items, allItems, onClose, flash }) {
  const [scope, setScope] = useState(items.length === 1 ? "item" : "secao");
  const [showPrices, setShowPrices] = useState(true);
  const chosen = scope === "todas" ? allItems : items;
  const heading = scope === "todas" ? "Minha coleção" : scope === "item" ? items[0]?.name : `Meu closet — ${title}`;

  function textLines() {
    return chosen.map((i) =>
      `• ${i.name}${i.size ? ` (tam. BR ${i.size})` : ""}${showPrices && i.price != null ? ` — ${brl(i.price)}` : ""}`
    );
  }
  async function shareTextOnly() {
    const text = [`PISANTE — ${heading}`, "", ...textLines(), "", "— PISANTE · Seu closet, sua história"].join("\n");
    if (navigator.share) { try { await navigator.share({ title: heading, text }); return; } catch {} }
    try { await navigator.clipboard.writeText(text); flash("Texto copiado"); } catch { flash("Não consegui copiar"); }
  }
  async function makeImage() {
    try { await document.fonts.load("110px Anton"); await document.fonts.ready; } catch {}
    const W = 1080, rowH = 150, headH = 260, footH = 130;
    const H = headH + Math.max(chosen.length, 1) * rowH + footH;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#141210"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f6f3ee"; ctx.font = "110px Anton, Impact, sans-serif";
    ctx.fillText("PISANTE", 60, 140);
    const w = ctx.measureText("PISANTE").width;
    ctx.fillStyle = "#e11d2e"; ctx.fillText(".", 60 + w, 140);
    ctx.fillStyle = "#d8d2c8"; ctx.font = "600 40px Inter, sans-serif";
    ctx.fillText(heading || "", 60, 210);
    let y = headH;
    for (const i of chosen) {
      ctx.fillStyle = "#221f1c"; ctx.beginPath(); ctx.roundRect(50, y, W - 100, rowH - 18, 24); ctx.fill();
      if (i.image) {
        try {
          const img = await new Promise((res, rej) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => res(im); im.onerror = rej; im.src = /^https:\/\//.test(i.image) ? `/api/image?url=${encodeURIComponent(i.image)}` : i.image; });
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(70, y + 16, 120, 100, 16); ctx.fill();
          ctx.drawImage(img, 74, y + 20, 112, 92);
        } catch {}
      }
      ctx.fillStyle = "#f6f3ee"; ctx.font = "700 36px Inter, sans-serif";
      const name = i.name.length > 42 ? i.name.slice(0, 42) + "…" : i.name;
      ctx.fillText(name, 220, y + 62);
      ctx.fillStyle = "#a39b90"; ctx.font = "400 32px Inter, sans-serif";
      const meta = [i.brand, i.size && `tam. BR ${i.size}`, showPrices && i.price != null && brl(i.price)].filter(Boolean).join(" · ");
      ctx.fillText(meta, 220, y + 108);
      y += rowH;
    }
    ctx.fillStyle = "#a39b90"; ctx.font = "34px Anton, Impact, sans-serif";
    ctx.fillText("PISANTE", 60, H - 55);
    const fw = ctx.measureText("PISANTE").width;
    ctx.fillStyle = "#e11d2e"; ctx.fillText(".", 60 + fw, H - 55);
    ctx.fillStyle = "#a39b90"; ctx.font = "600 30px Inter, sans-serif";
    ctx.fillText(" Seu closet, sua história", 60 + fw + 22, H - 55);
    return new Promise((res) => canvas.toBlob(res, "image/png"));
  }
  async function shareImage() {
    const blob = await makeImage();
    if (!blob) return flash("Não consegui gerar a imagem");
    const file = new File([blob], "pisante-minha-colecao.png", { type: "image/png" });
    const text = [`PISANTE — ${heading}`, "", ...textLines()].join("\n");
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ title: heading, text, files: [file] }); return; } catch {}
    }
    download(blob);
  }
  function download(blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "pisante-minha-colecao.png";
    a.click();
    URL.revokeObjectURL(a.href);
    flash("Imagem baixada: pisante-minha-colecao.png");
  }
  async function downloadImage() { const b = await makeImage(); if (b) download(b); }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose}>✕</button>
        <h3>Compartilhar</h3>
        <div className="field">
          <label>O que compartilhar</label>
          <div className="seg">
            {items.length === 1 && <button className={scope === "item" ? "on" : ""} onClick={() => setScope("item")}>Este par</button>}
            {items.length !== 1 && <button className={scope === "secao" ? "on" : ""} onClick={() => setScope("secao")}>Seção</button>}
            <button className={scope === "todas" ? "on" : ""} onClick={() => setScope("todas")}>Todas</button>
          </div>
        </div>
        <div className="toggle-row">
          <span>Mostrar preços</span>
          <button className={`switch ${showPrices ? "on" : ""}`} onClick={() => setShowPrices(!showPrices)} aria-label="Mostrar preços"><i /></button>
        </div>
        <div className="share-preview">
          <div className="share-wordmark" style={{ fontSize: 30 }}>PISANTE<span style={{ color: "var(--accent)" }}>.</span></div>
          <div className="hint" style={{ marginBottom: 8 }}>{heading}</div>
          {chosen.length === 0 && <div className="hint">Nada aqui ainda.</div>}
          {chosen.map((i) => (
            <div className="share-row" key={i.id}>
              {i.image ? <img className="thumb" src={i.image} alt="" referrerPolicy="no-referrer" onError={(e)=>{e.currentTarget.style.display="none";}} /> : <span style={{ fontSize: 30 }}>👟</span>}
              <span style={{ flex: 1 }}>{i.name}{i.size ? ` · BR ${i.size}` : ""}</span>
              {showPrices && i.price != null && <b>{brl(i.price)}</b>}
            </div>
          ))}
        </div>
        <button className="btn" onClick={shareImage}>Compartilhar imagem + texto</button>
        <button className="btn ghost" onClick={downloadImage}>Baixar imagem</button>
        <button className="btn ghost" onClick={shareTextOnly}>Copiar texto</button>
      </div>
    </div>
  );
}


function GoogleLink({ user, flash }) {
  const [linked, setLinked] = useState(() => load("pisante:google", ""));
  const [email, setEmail] = useState("");
  return (
    <div className="field">
      <label>Conta Google vinculada</label>
      {linked ? (
        <p className="hint">{linked} · <button className="mini" onClick={() => { setLinked(""); save("pisante:google", ""); }}>desvincular</button></p>
      ) : (
        <>
          <input type="email" placeholder="seu@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn ghost" onClick={() => {
            const e = email.trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return flash("E-mail inválido");
            setLinked(e); save("pisante:google", e); flash("Google vinculado: " + e);
          }}>Vincular minha conta Google</button>
          <p className="hint">Vincula o e-mail à coleção neste navegador. Nenhuma senha do Google é pedida.</p>
        </>
      )}
    </div>
  );
}
