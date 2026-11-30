import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseProduct,
  parsePrice,
  productUrl,
  productImage,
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
  assert.equal(parsePrice('$1,299.99'),1299.99);
  assert.equal(parsePrice('R$ 1.299,99'),1299.99);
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
