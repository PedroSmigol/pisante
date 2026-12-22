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

## Rodada de fidelidade (22/12/2026)

- Busca ampliada: 28 catálogos VTEX públicos testados (Authentic Feet, Artwalk,
  Magic Feet, DC Shoes, Öus, Reserva, Osklen, Quiksilver, Calvin Klein, Farm,
  New Balance, Asics, Mizuno, Olympikus, Fila, Umbro, Penalty, Kenner,
  Democrata, Ferracini, West Coast, Santa Lolla, Capodarte, Dakota, Usaflex,
  Piccadilly, Bottero, C&A) + Havaianas (Shopify). Marca citada na busca
  prioriza a loja da marca + multi-marca. Busca em português com sinônimos de
  cor/modelo ("tênis dunk branco e preto" → Dunk/Panda), código de estilo com
  chip SKU e selo "Código exato", filtro de itens que não são calçado.
- Layout: fonte Anton no logo/ADs, parede de ADs com ano e listras, sheets
  deslizando, cards em cascata, shimmer + fade-in nas fotos, hover com zoom,
  pontos animados na busca.
- Compartilhar: por par/seção/todas, preview, mostrar/ocultar preços, imagem
  gerada em canvas com wordmark PISANTE. (`pisante-minha-colecao.png`),
  compartilhar imagem+texto, baixar imagem ou copiar texto.
- Estatísticas: marca favorita, silhueta mais comum, tamanhos, gasto por ano
  com total e média. Filtro por marca no closet, condição/data/foto própria no
  cadastro, atualizar preços da wishlist, vincular e-mail Google em Opções.
- Limitações vs. original do Muse: sem GOAT/StockX (403 anti-bot, sem API
  pública sem chave) — logo sem preço em USD nem catálogo global/retros;
  Melissa/Rider (Oracle) e Ipanema/Grendha/Cartago/Zaxy/Arezzo/Schutz/Vans/
  Converse/Puma/Nike BR sem catálogo público acessível; leitor de etiqueta só
  código de barras (BarcodeDetector) + digitação, sem extração por foto/IA;
  login/coleção em localStorage (sem sincronização entre aparelhos) até
  conectar banco (ver seção de banco acima).

## Catálogo ampliado (22/12/2026)

- **Catálogo local embutido** (`app/lib/catalog.json`, 21.161 SKUs, ~2,1 MB):
  datasets abertos CC0 (Nike/adidas Global Catalogue 2026, cotatenis,
  rimadas89 Nike/Puma, kaushiksuresh147 adidas-vs-nike) + sneakerspulse
  (preços medianos de revenda GOAT/StockX, CC BY 4.0 — atribuição no rodapé).
  Busca local por nome/marca/style code mesclada às lojas, selo
  "Catálogo PISANTE", preço US$ de referência quando existe. É snapshot
  estático (2022–2026 conforme a fonte), não preço ao vivo.
- **Lojas BR novas (VTEX)**: Skechers, Under Armour, The North Face,
  Columbia, Redley, Crocs.
- **Lojas internacionais (Shopify, USD)**: Kith, Undefeated, Sneaker
  Politics, Extra Butter, Concepts, Shoe Palace, A Ma Maniére, Union LA —
  só para marcas/modelos globais ou código, em lotes com cache de 1h
  (rajada na Shopify pode gerar 403; degrada graciosamente).
- Pesquisa de APIs estilo GOAT (22/12/2026): GOAT/StockX/Nike/adidas/Puma BR
  bloqueiam (403, sem API pública); KicksDB/sneakersapi.dev fecharam cadastro
  novo — sucessor é o **Packet (pckt.sh)**, free 500 créditos/mês com cadastro
  grátis, Developer US$ 39/mês. Sem chave, o teto é o catálogo aberto acima.

## Catálogo GOAT/StockX via Packet (opcional)

A busca pode consultar o catálogo em cache do **GOAT e do StockX** pela API do
[Packet](https://pckt.sh) (foto padronizada, style code e menor preço de
revenda em US$). É opcional: sem a chave, a busca continua igual (catálogo
embutido + lojas).

Para ligar na Vercel:

1. Crie a conta grátis em https://pckt.sh, confirme o e-mail e crie uma
   **API Key** no painel (seção API Keys). Plano free: 500 créditos/mês,
   sem cartão. Cada busca em cache custa 0,3 crédito por fonte
   (GOAT + StockX = 0,6 por busca nova; buscas repetidas usam cache de 6h
   no servidor e não gastam crédito).
2. Na Vercel, abra o projeto PISANTE → **Settings → Environment Variables**.
3. Adicione a variável **`PCKT_API_KEY`** com o valor da chave, marcando
   Production (e Preview, se quiser). **Nunca** coloque a chave no código
   nem no GitHub — só nessa tela.
4. Faça um novo deploy (**Deployments → ⋯ → Redeploy**) para a variável valer.

A chave é usada só no servidor (`app/api/search/route.js`), nunca vai para o
navegador. A consulta ao Packet só acontece em busca por código de estilo ou
marca/modelo global (Nike, Jordan, adidas, Puma etc.), para economizar os
créditos do plano free; se a API falhar ou os créditos acabarem, a busca
segue normalmente com as outras fontes.
