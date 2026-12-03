import { test } from "node:test";
import assert from "node:assert/strict";
import { extractProductWithFetch } from "../lib/product-extractor";
import { mercadoLivreIds, mercadoLivreRedirect, parseMercadoLivreApi, parseMercadoLivreSocial } from "../lib/product-mercadolivre";
import { productUrl } from "../lib/product";
import { prepareGiftSave } from "../lib/gift-save";

const short = "https://meli.la/23kxefR";
const direct = "https://produto.mercadolivre.com.br/MLB-4953642841-adaptador-_JM";
const userProduct = "https://www.mercadolivre.com.br/adaptador/up/MLBU4471054156?pdp_filters=item_id:MLB4953642841";
const photo = "https://http2.mlstatic.com/D_NQ_NP_123456-MLB123456789_012026-O.webp";
const item = { id: "MLB4953642841", title: "Adaptador USB-C", pictures: [{ secure_url: photo }], price: 39.9, currency_id: "BRL" };
const html = (text: string, status = 200) => new Response(text, { status, headers: { "content-type": "text/html" } });
function fixture(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (input, options) => {
    const url = String(input); calls.push(url);
    assert.equal(options?.redirect, "manual");
    assert.equal(new Headers(options?.headers).has("authorization"), false);
    assert.equal(new Headers(options?.headers).has("cookie"), false);
    const route = routes[url];
    assert.ok(route, `Destino não previsto: ${url}`);
    return route();
  };
  return { fetcher, calls };
}

test("Mercado Livre: links brasileiros, intermediário .com e IDs exatos de anúncios", () => {
  assert.equal(productUrl("https://www.mercadolivre.com/sec/teste").hostname, "www.mercadolivre.com");
  assert.deepEqual(mercadoLivreIds(new URL(direct)), { item: item.id, catalog: null });
  assert.deepEqual(mercadoLivreIds(new URL(userProduct)), { item: item.id, catalog: null });
  assert.equal(productUrl("https://www.mercadolivre.com.br/produto/up/MLBU4471054156#origin=share&wid=MLB4953642841").searchParams.get("wid"), item.id);
  assert.deepEqual(mercadoLivreIds(new URL("https://www.mercadolivre.com.br/produto/p/MLB12345678?wid=MLB4953642841")), { item: item.id, catalog: "MLB12345678" });
  assert.deepEqual(mercadoLivreIds(new URL("https://www.mercadolivre.com.br/produto/up/MLBU4471054156")), { item: null, catalog: null });
  assert.deepEqual(mercadoLivreIds(new URL("https://evil.example/MLB-4953642841")), { item: null, catalog: null });
});

test("Mercado Livre: segue HTTP e navegação literal do link curto e salva metadados", async () => {
  const middle = "https://www.mercadolivre.com/sec/teste";
  const f = fixture({
    [short]: () => new Response(null, { status: 302, headers: { location: middle } }),
    [middle]: () => html(`<title>Mercado Libre</title><script>window.location.replace(${JSON.stringify(direct)})</script>`),
    [direct]: () => html(`<meta property="og:title" content="Adaptador USB-C"><meta property="og:image" content="${photo}"><meta property="product:price:amount" content="39.90"><meta property="product:price:currency" content="BRL">`),
  });
  const saved = await prepareGiftSave({ description: "", url: short }, null, true, url => extractProductWithFetch(url, f.fetcher));
  assert.equal(saved.fields.description, item.title);
  assert.equal(saved.fields.image_url, photo);
  assert.equal(saved.fields.price, 39.9);
  assert.equal(saved.fields.url, short);
  assert.equal(saved.warning, undefined);
  assert.deepEqual(f.calls, [short, middle, direct]);
});

test("Mercado Livre: meta refresh, URL canônica da ponte e validação dos destinos", () => {
  assert.equal(mercadoLivreRedirect(`<meta http-equiv="Refresh" content="0; URL='${direct}'">`, new URL(short))?.href, direct);
  assert.equal(mercadoLivreRedirect(`<link rel="canonical" href="${direct}">`, new URL(short))?.href, direct);
  // A canonical URL must not discard the seller/variant query of a real product.
  assert.equal(mercadoLivreRedirect(`<link rel="canonical" href="https://www.mercadolivre.com.br/p/MLB12345678">`, new URL(userProduct)), null);
  for (const url of ["https://127.0.0.1/", "https://evil.example/", "https://www.mercadolivre.com.evil.example/", "http://www.mercadolivre.com.br/x", "https://user:secret@www.mercadolivre.com.br/x"]) {
    assert.equal(mercadoLivreRedirect(`<script>window.location.href = ${JSON.stringify(url)}</script>`, new URL(short)), null);
  }
  assert.equal(mercadoLivreRedirect(`<script>window.location.href = ${JSON.stringify(direct)}</script>`, new URL("https://www.amazon.com.br/")), null);
});

test("Mercado Livre: API pública recupera anúncio exato quando HTML está bloqueado", async () => {
  const f = fixture({
    [userProduct]: () => html("<title>Access denied</title>", 403),
    [`https://api.mercadolibre.com/items/${item.id}`]: () => Response.json(item),
  });
  const result = await extractProductWithFetch(userProduct, f.fetcher);
  assert.equal(result.description, item.title);
  assert.equal(result.image_url, photo);
  assert.equal(result.price, 39.9);
  assert.equal(result.currency, "BRL");
});

test("Mercado Livre: preenche dados ausentes sem trocar os metadados que a página forneceu", async () => {
  const f = fixture({
    [direct]: () => html(`<meta property="og:title" content="Minha variante"><meta property="og:image" content="${photo}">`),
    [`https://api.mercadolibre.com/items/${item.id}`]: () => Response.json(item),
  });
  const result = await extractProductWithFetch(direct, f.fetcher);
  assert.equal(result.description, "Minha variante");
  assert.equal(result.image_url, photo);
  assert.equal(result.price, 39.9);
});

test("Mercado Livre: mantém a foto disponível mesmo com HTML e API bloqueados", async () => {
  const f = fixture({
    [direct]: () => html(`<meta property="og:title" content="Bloqueado"><meta property="og:image" content="${photo}">`, 403),
    [`https://api.mercadolibre.com/items/${item.id}`]: () => html("Bloqueado", 403),
  });
  const result = await extractProductWithFetch(direct, f.fetcher);
  assert.equal(result.description, "");
  assert.equal(result.image_url, photo);
  assert.equal(result.price, null);
});

test("Mercado Livre: título genérico não vira produto ou resultado de sucesso", async () => {
  const f = fixture({ [short]: () => html("<title>Mercado Libre</title>") });
  await assert.rejects(extractProductWithFetch(short, f.fetcher), /Mercado Livre bloqueou/);
});
test("Mercado Livre: Error em página /up sem anúncio associado retorna falha, mesmo com HTTP 200", async () => {
  const url = "https://www.mercadolivre.com.br/jogo-6-trava-espetos-churrasco-suporte-para-virar-o-espeto/up/MLBU1454246416";
  const f = fixture({ [url]: () => html("<title>Error</title>") });
  await assert.rejects(extractProductWithFetch(url, f.fetcher), /Mercado Livre bloqueou/);
  assert.deepEqual(f.calls, [url]);
});
test("Mercado Livre: Error com HTTP 200 ainda permite recuperar os dados do anúncio pela API", async () => {
  const f = fixture({
    [direct]: () => html("<title>Error</title>"),
    [`https://api.mercadolibre.com/items/${item.id}`]: () => Response.json(item),
  });
  const result = await extractProductWithFetch(direct, f.fetcher);
  assert.equal(result.description, item.title);
  assert.equal(result.price, item.price);
});
test("Mercado Livre: nome e foto de compartilhamento têm prioridade sobre o título Error da página", async () => {
  const url = "https://www.mercadolivre.com.br/trava-espetos/up/MLBU1454246416";
  const f = fixture({ [url]: () => html(`<title>Error</title><h1 class="ui-pdp-title">Error</h1><meta property="og:title" content="Jogo 6 Trava Espetos"><meta property="og:image" content="${photo}">`) });
  const saved = await prepareGiftSave({ description: "", url }, null, true, link => extractProductWithFetch(link, f.fetcher));
  assert.equal(saved.fields.description, "Jogo 6 Trava Espetos");
  assert.equal(saved.fields.image_url, photo);
  assert.equal(saved.fields.price, null);
  assert.equal(saved.warning, undefined);
});
test("Mercado Livre: aproveita nome e foto públicos da prévia mesmo em HTTP 403, sem importar preço", async () => {
  const url = "https://www.mercadolivre.com.br/trava-espetos/up/MLBU1454246416";
  const f = fixture({ [url]: () => html(`<title>Error</title><meta property="og:title" content="Jogo 6 Trava Espetos"><meta property="og:image" content="${photo}"><meta property="product:price:amount" content="123.45">`, 403) });
  const result = await extractProductWithFetch(url, f.fetcher);
  assert.equal(result.description, "Jogo 6 Trava Espetos");
  assert.equal(result.image_url, photo);
  assert.equal(result.price, null);
});
test("Mercado Livre: Twitter Cards funcionam sem Open Graph; logotipos e verificações não viram produtos", async () => {
  const url = new URL("https://www.mercadolivre.com.br/trava-espetos/up/MLBU1454246416");
  const result = parseMercadoLivreSocial(`<meta name="twitter:title" content="Trava Espetos"><meta name="twitter:image:src" content="${photo}">`, url);
  assert.equal(result?.description, "Trava Espetos");
  assert.equal(result?.image_url, photo);
  const logo = "https://http2.mlstatic.com/frontend-assets/ui-navigation/mercadolibre/logo__small@2x.png";
  assert.equal(parseMercadoLivreSocial(`<meta property="og:title" content="Mercado Libre"><meta property="og:image" content="${logo}">`, url), null);
  assert.equal(parseMercadoLivreSocial(`<meta property="og:title" content="Error 403"><meta property="og:image" content="${photo}">`, url), null);
  const f = fixture({ [url.href]: () => html(`<title>Mercado Libre</title><meta property="og:image" content="${logo}">`) });
  await assert.rejects(extractProductWithFetch(url.href, f.fetcher), /Mercado Livre bloqueou/);
});

test("Mercado Livre: falhas de acesso não apagam dados anteriores ao editar", async () => {
  const f = fixture({ [short]: () => html("Acesso negado", 403) });
  const previous = { url: short, image_url: null, price: 89.92, currency: "BRL", price_checked_at: "2026-11-30T00:00:00Z" };
  const saved = await prepareGiftSave({ description: "Suporte Wolverine", url: short }, previous, true, url => extractProductWithFetch(url, f.fetcher));
  assert.equal(saved.fields.description, "Suporte Wolverine");
  assert.equal(saved.fields.price, previous.price);
  assert.equal(saved.fields.price_checked_at, previous.price_checked_at);
  assert.ok(saved.warning);
});

test("Mercado Livre: API exige ID correspondente e moeda brasileira; catálogo não inventa preço", () => {
  assert.equal(parseMercadoLivreApi({ ...item, id: "MLB11111111" }, new URL(direct)), null);
  assert.equal(parseMercadoLivreApi({ ...item, error: "not_found" }, new URL(direct)), null);
  assert.equal(parseMercadoLivreApi({ ...item, currency_id: "USD" }, new URL(direct))?.price, null);
  const url = new URL("https://www.mercadolivre.com.br/p/MLB12345678");
  const catalog = parseMercadoLivreApi({ ...item, id: "MLB12345678", name: "Catálogo" }, url);
  assert.equal(catalog?.image_url, photo);
  assert.equal(catalog?.price, null);
});
