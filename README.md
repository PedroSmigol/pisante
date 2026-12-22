# PISANTE — Seu closet, sua história

Catálogo pessoal de tênis, sandálias e chinelos: o que você **tem**, o que **quer** e o que **já teve**.
Busca com sugestões em lojas brasileiras, busca por código de estilo (SKU), leitor de código de barras
da etiqueta, estatísticas da coleção, compartilhamento por par ou seção, tema claro/escuro/sistema.

Versão standalone (fora do Muse) feita para rodar na **Vercel**.

## Stack

- **Next.js 15 (App Router)** + React 19 — um único projeto: página + rota de API serverless.
- Sem dependências além de `next`/`react`/`react-dom`. CSS puro, sem framework de UI.
- Busca: rota `GET /api/search?q=...` roda no servidor e consulta catálogos públicos, sem chave:
  - VTEX (API pública de catálogo): Authentic Feet, Artwalk, Magic Feet, Kenner, Democrata
  - Shopify (predictive search público): Havaianas
  - Resultados deduplicados por nome (menor preço) e ordenados por preço.
  - Se uma loja cair ou bloquear, as outras continuam respondendo (degradação graciosa).

## Rodar local

```bash
cd pisante-vercel
npm install
npm run dev      # http://localhost:3000
```

Build de produção:

```bash
npm run build
npm start
```

## Publicar na Vercel

1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project → Import** o repositório. Framework detectado: Next.js.
3. **Deploy** — nenhuma variável de ambiente é necessária para o MVP.

## Login e banco de dados (estado atual e próximos passos)

**Hoje (MVP, sem env vars):** funciona 100% no navegador.

- Conta simples por e-mail/senha: a senha é guardada como hash SHA-256 no `localStorage`
  (nunca em texto puro) e cada conta tem sua coleção separada no mesmo navegador.
- A coleção (tenho/quero/já tive) persiste em `localStorage`, por conta ou como visitante.
- Limitação: a coleção **não sincroniza entre aparelhos** e some se limpar os dados do navegador.

**Para login/banco definitivos** (sincronização entre aparelhos), o caminho é:

1. Criar um banco Postgres na Vercel (**Storage → Create → Neon Postgres**) — isso injeta
   `DATABASE_URL` automaticamente no projeto.
2. Definir `AUTH_SECRET` nas Environment Variables da Vercel (ver `.env.example`).
3. Adicionar autenticação de verdade (ex.: Auth.js/NextAuth com provedor de credenciais ou Google)
   e rotas `/api/colecao` (GET/POST/PUT/DELETE) lendo/gravando no Postgres, trocando as chamadas
   de `localStorage` em `app/page.js` por `fetch` nessas rotas.
4. Migrar a coleção local existente na primeira entrada (importar do `localStorage` para o banco).

Nada disso é necessário para publicar e usar agora.

## Limitações conhecidas da busca

- **GOAT** não é consultado: o site fica atrás de proteção anti-bot (Cloudflare) e não oferece
  API pública sem chave. A cobertura atual é das lojas brasileiras acima.
- Marcas como **Melissa e Rider** (plataforma Oracle, sem API pública legível) e
  **Ipanema/Grendha/Cartago/Zaxy/Arezzo/Schutz** não expõem catálogo público — ficam de fora;
  produtos dessas marcas aparecem quando vendidos pelas lojas VTEX/Shopify listadas, e sempre
  dá para adicionar manualmente no Meu closet.
- Busca por SKU/código funciona quando a loja indexa o código (comum nas VTEX); código de barras
  (EAN) nem sempre é indexado — nesse caso, busque pelo código de estilo impresso na etiqueta.
- O leitor de câmera usa `BarcodeDetector` (Chrome/Android e navegadores Chromium). No iPhone/Safari
  ele não existe: a tela oferece digitar o código manualmente.
- Preços e disponibilidade vêm das lojas no momento da busca e podem mudar.
