import { load } from "cheerio";
import { productImage } from "./product-image";
export { productImage } from "./product-image";
export class ProductExtractionError extends Error {}

export const shopHosts = [
  "amazon.com.br",
  "www.amazon.com.br",
  "amazon.com",
  "www.amazon.com",
  "amzn.to",
  "a.co",
  "mercadolivre.com.br",
  "www.mercadolivre.com.br",
  "produto.mercadolivre.com.br",
  "click.mercadolivre.com.br",
  "meli.la",
  "magazineluiza.com.br",
  "www.magazineluiza.com.br",
  "magalu.com",
  "www.magalu.com",
  "kabum.com.br",
  "www.kabum.com.br",
  "americanas.com.br",
  "www.americanas.com.br",
  "shopee.com.br",
  "www.shopee.com.br",
  "br.shp.ee",
  "shope.ee",
  "aliexpress.com",
  "www.aliexpress.com",
  "pt.aliexpress.com",
  "a.aliexpress.com",
];
export function productUrl(value: string): URL {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !shopHosts.includes(url.hostname)
  )
    throw new ProductExtractionError(
      "Loja não suportada para preenchimento automático. Você pode salvar o link e preencher o nome manualmente.",
    );
  url.hash = "";
  return url;
}
export type ProductMetadata = {
  description: string;
  image_url: string | null;
  price: number | null;
  currency: "BRL" | "USD" | "EUR" | null;
  url: string;
  checked_at: string;
};
export function parsePrice(value: unknown): number | null {
  if (typeof value === "number")
    return Number.isFinite(value) && value >= 0 && value < 100000000
      ? Math.round(value * 100) / 100
      : null;
  if (typeof value !== "string") return null;
  let text = value
    .trim()
    .replace(/(?:R\$|US\$|BRL|USD|EUR|€|\$)\s*/gi, "")
    .replace(/\s/g, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  if (text.includes(","))
    text =
      text.lastIndexOf(".") > text.lastIndexOf(",")
        ? text.replace(/,/g, "")
        : text.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  return parsePrice(Number(text));
}
function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function productNode(
  value: unknown,
  depth = 0,
): Record<string, unknown> | null {
  if (depth > 10) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = productNode(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const node = object(value);
  if (!node) return null;
  const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
  if (types.some((t) => typeof t === "string" && /(?:^|\/)Product$/.test(t)))
    return node;
  for (const key of ["@graph", "mainEntity", "itemListElement", "item"]) {
    const found = productNode(node[key], depth + 1);
    if (found) return found;
  }
  return null;
}
function imageValue(value: unknown, depth = 0): string | null {
  if (depth > 10) return null;
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return imageValue(value[0], depth + 1);
  const node = object(value);
  return node ? imageValue(node.url || node.contentUrl, depth + 1) : null;
}
export function parseProduct(
  html: string,
  url: string,
  now = new Date(),
): ProductMetadata {
  const $ = load(html);
  let node: Record<string, unknown> | null = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (node) return;
    try {
      node = productNode(JSON.parse($(el).text()));
    } catch {
      /* A page may contain other malformed metadata blocks. */
    }
  });
  const p = object(node);
  const rawOffers = p?.offers;
  const offer = object(Array.isArray(rawOffers) ? rawOffers[0] : rawOffers);
  const meta = (key: string) =>
    $(`meta[property="${key}"],meta[name="${key}"]`)
      .first()
      .attr("content")
      ?.trim() || "";
  const clean = (v: string) => v.replace(/\s+/g, " ").trim();
  const title = clean(
    typeof p?.name === "string"
      ? p.name
      : $("#productTitle").first().text() ||
          $("h1.ui-pdp-title").first().text() ||
          meta("og:title") ||
          meta("twitter:title") ||
          $("title").text(),
  ).slice(0, 200);
  if (
    !title ||
    /robot check|captcha|access denied|acesso negado|verifique que voc[eê]|sorry.{0,10}something went wrong/i.test(
      title,
    )
  )
    throw new ProductExtractionError(
      "A loja não disponibilizou os dados deste produto. Preencha o nome manualmente; o link pode ser salvo normalmente.",
    );
  const currencyValue = String(
    offer?.priceCurrency ||
      object(offer?.priceSpecification)?.priceCurrency ||
      meta("product:price:currency") ||
      meta("og:price:currency") ||
      "",
  ).toUpperCase();
  let currency: ProductMetadata["currency"] = ["BRL", "USD", "EUR"].includes(
    currencyValue,
  )
    ? (currencyValue as ProductMetadata["currency"])
    : null;
  let price =
    [
      offer?.price,
      object(offer?.priceSpecification)?.price,
      offer?.lowPrice,
      meta("product:price:amount"),
      meta("og:price:amount"),
    ]
      .map(parsePrice)
      .find((v) => v !== null) ?? null;
  if (price === null) {
    const amazon = $(
      "#corePrice_feature_div .a-price .a-offscreen, #corePriceDisplay_desktop_feature_div .a-price .a-offscreen, #corePriceDisplay_mobile_feature_div .a-price .a-offscreen, #priceblock_ourprice, #priceblock_dealprice",
    )
      .first()
      .text();
    const ml = $(".ui-pdp-price__second-line .andes-money-amount").first();
    const fraction = ml.find(".andes-money-amount__fraction").first().text();
    const cents = ml.find(".andes-money-amount__cents").first().text();
    price = parsePrice(
      amazon || (fraction ? `${fraction},${cents || "00"}` : ""),
    );
  }
  if (price !== null && !currency) {
    const host = new URL(url).hostname;
    currency = host.endsWith(".com.br")
      ? "BRL"
      : host === "amazon.com" || host === "www.amazon.com"
        ? "USD"
        : null;
  }
  if (!currency) price = null;
  const image =
    [
      imageValue(p?.image),
      meta("og:image:secure_url"),
      meta("og:image"),
      meta("twitter:image"),
      $("#landingImage").attr("data-old-hires"),
      $("#landingImage").attr("src"),
    ]
      .filter((v): v is string => typeof v === "string")
      .map((v) => productImage(v, url))
      .find((v) => v !== null) ?? null;
  return {
    description: title,
    image_url: image,
    price,
    currency: price !== null ? currency : null,
    url,
    checked_at: now.toISOString(),
  };
}
