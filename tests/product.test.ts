import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseProduct,
  parsePrice,
  productUrl,
  productImage,
  parseProductPreview,
  shopeeProductIds,
  parseShopeeItem,
} from "../lib/product";
import { canExtract } from "../lib/product-limit";

test("JSON-LD Product dentro de graph: nome, imagem e preço da oferta", () => {
  const html = `<script type="application/ld+json">${JSON.stringify({ "@graph": [{ "@type": "Product", name: "Livro da família", image: ["https://m.media-amazon.com/images/I/livro.jpg"], offers: { "@type": "Offer", price: "79.90", priceCurrency: "BRL" } }] })}</script>`;
  const p = parseProduct(
    html,
    "https://www.amazon.com.br/dp/EXEMPLO",
    new Date("2026-01-01T00:00:00Z"),
  );
  assert.equal(p.description, "Livro da família");
  assert.equal(p.price, 79.9);
  assert.equal(p.currency, "BRL");
  assert.match(p.image_url!, /^https:\/\/m.media-amazon.com/);
});
test("Metadados Open Graph funcionam sem dados específicos da loja", () => {
  const p = parseProduct(
    '<meta property="og:title" content="Café &amp; carinho"><meta property="og:image" content="https://a-static.mlcdn.com.br/produto.png"><meta property="product:price:amount" content="1.299,90"><meta property="product:price:currency" content="BRL">',
    "https://www.magazineluiza.com.br/produto",
  );
  assert.equal(p.description, "Café & carinho");
  assert.equal(p.price, 1299.9);
  assert.ok(p.image_url);
});
test("Seletores de preço Amazon e Mercado Livre não usam preço de anúncios relacionados", () => {
  const a = parseProduct(
    '<span id="productTitle">Livro</span><div id="corePrice_feature_div"><span class="a-price"><span class="a-offscreen">R$ 59,90</span></span></div><span class="a-price"><span class="a-offscreen">R$ 1,00</span></span>',
    "https://www.amazon.com.br/dp/EXEMPLO",
  );
  assert.equal(a.price, 59.9);
  const m = parseProduct(
    '<h1 class="ui-pdp-title">Fone</h1><div class="ui-pdp-price__second-line"><span class="andes-money-amount"><span class="andes-money-amount__fraction">1.299</span><span class="andes-money-amount__cents">99</span></span></div>',
    "https://produto.mercadolivre.com.br/MLB-EXEMPLO",
  );
  assert.equal(m.price, 1299.99);
});
test("Dados ausentes não viram preço zero nem foto inventada; bloqueios geram fallback", () => {
  const p = parseProduct(
    "<title>Um presente</title>",
    "https://www.kabum.com.br/produto/1",
  );
  assert.equal(p.price, null);
  assert.equal(p.image_url, null);
  assert.throws(() =>
    parseProduct("<title>Robot Check</title>", "https://www.amazon.com.br/"),
  );
  assert.equal(parsePrice("a partir de 10 até 20"), null);
  assert.equal(parsePrice(""), null);
  assert.equal(parsePrice(-1), null);
  assert.equal(parsePrice("0,00"), 0);
  assert.equal(parsePrice("$1,299.99"), 1299.99);
  assert.equal(parsePrice("R$ 1.299,99"), 1299.99);
});
test("Página de erro HTTP 200 não vira nome de produto; foto disponível ainda é aproveitada", () => {
  const url = "https://www.mercadolivre.com.br/produto/up/MLBU1454246416";
  for (const title of ["Error", "Erro", "Error 403", "403 Forbidden", "Error - Mercado Libre", "Página não encontrada", "Something went wrong"]) {
    assert.throws(() => parseProduct(`<title>${title}</title>`, url));
    const result = parseProduct(`<title>${title}</title><meta property="og:image" content="https://http2.mlstatic.com/foto.webp"><meta property="product:price:amount" content="123.45">`, url);
    assert.equal(result.description, "");
    assert.equal(result.price, null);
    assert.equal(result.image_url, "https://http2.mlstatic.com/foto.webp");
  }
  assert.equal(parseProduct('<title>Jogo Trial and Error</title>', url).description, "Jogo Trial and Error");
});
test("Extração rejeita endereços privados, credenciais, portas e redirecionamentos fora das lojas", () => {
  for (const url of [
    "http://www.amazon.com.br/x",
    "https://127.0.0.1/",
    "https://169.254.169.254/",
    "https://localhost/",
    "https://www.amazon.com.br.evil.example/",
    "https://www.amazon.com.br@evil.example/",
    "https://www.amazon.com.br:444/x",
    "file:///etc/passwd",
  ])
    assert.throws(() => productUrl(url));
  assert.throws(() =>
    productUrl(new URL("http://127.0.0.1/", "https://amzn.to/abc").href),
  );
  assert.equal(productUrl("https://amzn.to/abc").hostname, "amzn.to");
  assert.equal(productImage("https://127.0.0.1/x"), null);
  assert.equal(productImage("javascript:alert(1)"), null);
  assert.equal(productImage("https://mlstatic.com.evil.example/x"), null);
});
test("Limite de consultas por participante e janela", () => {
  for (let i = 0; i < 6; i++) assert.equal(canExtract("test-user", 1000), true);
  assert.equal(canExtract("test-user", 1001), false);
  assert.equal(canExtract("test-user", 61001), true);
});
test("Recupera foto sem exigir nome ou preço, inclusive em outros CDNs", () => {
  const p = parseProduct(
    '<meta property="OG:IMAGE" content="//cdn.shopify.com/s/files/presente.jpg">',
    "https://havaianas.com.br/products/exemplo",
  );
  assert.equal(p.description, "");
  assert.equal(p.price, null);
  assert.equal(p.image_url, "https://cdn.shopify.com/s/files/presente.jpg");
});
test("Tenta todas as imagens de Open Graph e JSON-LD, não só a primeira", () => {
  const html =
    '<meta property="og:image" content="data:image/png;base64,x"><meta property="og:image" content="https://img.lojasrenner.com.br/item/foto.jpg">';
  assert.equal(
    parseProduct(html, "https://www.lojasrenner.com.br/p/exemplo").image_url,
    "https://img.lojasrenner.com.br/item/foto.jpg",
  );
  const json = {
    "@type": "Product",
    name: "Produto",
    image: ["javascript:bad", "https://cdn.shopify.com/imagem.jpg"],
  };
  assert.equal(
    parseProduct(
      `<script type="application/ld+json">${JSON.stringify(json)}</script>`,
      "https://havaianas.com.br/",
    ).image_url,
    "https://cdn.shopify.com/imagem.jpg",
  );
});
test("Lê alternativas de prévia Twitter, image_src, itemprop e JSON-LD de página", () => {
  for (const html of [
    '<meta name="twitter:image:src" content="/foto.jpg">',
    '<link rel="image_src" href="/foto.jpg">',
    '<meta itemprop="image" content="/foto.jpg">',
    '<script type="application/ld+json">{"@type":"WebPage","primaryImageOfPage":{"@type":"ImageObject","url":"/foto.jpg"}}</script>',
  ])
    assert.equal(
      parseProduct(html, "https://havaianas.com.br/products/exemplo").image_url,
      "https://havaianas.com.br/foto.jpg",
    );
});
test("Normaliza imagens HTTP públicas para HTTPS e mantém bloqueio a destinos locais", () => {
  assert.equal(
    productImage("http://cdn.shopify.com/foto.jpg"),
    "https://cdn.shopify.com/foto.jpg",
  );
  for (const url of [
    "https://127.0.0.1/foto.jpg",
    "https://[::1]/foto.jpg",
    "https://intranet/foto.jpg",
    "https://x.local/foto.jpg",
    "https://169.254.169.254/foto.jpg",
    "https://user:senha@cdn.shopify.com/foto.jpg",
  ])
    assert.equal(productImage(url), null);
});
test("Recupera apenas imagem quando há erro HTTP e a página ainda fornece metadados", () => {
  const p = parseProductPreview(
    '<meta property="og:title" content="Indisponível"><meta property="og:image" content="https://cdn.shopify.com/foto.jpg">',
    "https://havaianas.com.br/",
    403,
  );
  assert.equal(p.description, "");
  assert.ok(p.image_url);
  assert.equal(p.price, null);
  assert.throws(() =>
    parseProductPreview(
      "<title>Access denied</title>",
      "https://havaianas.com.br/",
      403,
    ),
  );
});
test("Aceita os domínios dos links da lista da Evelise", () => {
  assert.equal(
    productUrl("https://www.lojasrenner.com.br/p/produto/-/A-930094234-br.lr")
      .hostname,
    "www.lojasrenner.com.br",
  );
  assert.equal(
    productUrl("https://havaianas.com.br/products/kit-presente").hostname,
    "havaianas.com.br",
  );
});
test("Shopee: links curtos e diretos, IDs do item e normalização de parâmetros", () => {
  assert.equal(
    productUrl("https://br.shp.ee/SSWDrHMG").href,
    "https://br.shp.ee/SSWDrHMG",
  );
  const direct = productUrl(
    "https://shopee.com.br/product/1006215031/40034800696?d_id=52023&uls_trackid=teste",
  );
  assert.equal(
    direct.href,
    "https://shopee.com.br/product/1006215031/40034800696",
  );
  assert.deepEqual(shopeeProductIds(direct), {
    shopId: "1006215031",
    itemId: "40034800696",
  });
  assert.equal(
    productUrl("https://shopee.com.br/Produto-i.1006215031.40034800696").href,
    direct.href,
  );
  assert.equal(shopeeProductIds("https://evil.example/product/100/200"), null);
});
test("Shopee: usa imagem e preço apenas do produto com os IDs solicitados", () => {
  const url = "https://shopee.com.br/product/1006215031/40034800696";
  const data = {
    shopid: 1006215031,
    itemid: 40034800696,
    name: "Produto de teste",
    image: "br-11134207-imagem-de-teste",
    price: 1990000,
    currency: "BRL",
  };
  const result = parseShopeeItem({ error: 0, data }, url);
  assert.equal(result?.price, 19.9);
  assert.equal(
    result?.image_url,
    "https://down-br.img.susercontent.com/file/br-11134207-imagem-de-teste",
  );
  assert.equal(
    parseShopeeItem({ error: 0, data: { ...data, itemid: 999 } }, url),
    null,
  );
  assert.equal(parseShopeeItem({ error: 1, data }, url), null);
});
test("Track&Field: aceita o link informado e lê microdados de nome, imagem e preço", () => {
  const url = "https://www.tf.com.br/necessaire-rolinho-misso-tfa830051/p";
  assert.equal(productUrl(url).href, url);
  assert.equal(
    productUrl(url.replace("www.tf.com.br", "tf.com.br")).hostname,
    "tf.com.br",
  );
  const p = parseProduct(
    '<h1 itemprop="name">Necessaire Rolinho Misso</h1><meta itemprop="price" content="119.90"><meta itemprop="priceCurrency" content="BRL"><meta property="og:image" content="https://loja.vtexassets.com/arquivos/ids/123/necessaire.jpg">',
    url,
  );
  assert.equal(p.description, "Necessaire Rolinho Misso");
  assert.equal(p.price, 119.9);
  assert.equal(p.currency, "BRL");
  assert.equal(
    p.image_url,
    "https://loja.vtexassets.com/arquivos/ids/123/necessaire.jpg",
  );
});
test("Track&Field: alternativa VTEX e imagem sem outros dados", () => {
  const url = "https://www.tf.com.br/necessaire-rolinho-misso-tfa830051/p";
  const p = parseProduct(
    '<span class="vtex-store-components-3-x-productBrand">Necessaire</span><span class="vtex-product-price-1-x-sellingPriceValue">R$ 119,90</span><img class="vtex-store-components-3-x-productImageTag" src="https://loja.vtexassets.com/foto.jpg">',
    url,
  );
  assert.equal(p.description, "Necessaire");
  assert.equal(p.price, 119.9);
  assert.ok(p.image_url);
  const imageOnly = parseProduct(
    '<meta property="og:image" content="https://loja.vtexassets.com/foto.jpg">',
    url,
  );
  assert.equal(imageOnly.description, "");
  assert.ok(imageOnly.image_url);
  assert.throws(() => productUrl("https://www.tf.com.br.evil.example/produto"));
});
