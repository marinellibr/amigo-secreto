import { load } from "cheerio";
import { productImage } from "./product-image";
export { productImage } from "./product-image";
export class ProductExtractionError extends Error {}

export function isProductErrorTitle(title: string): boolean {
  return /^(?:(?:error|erro)(?:\s*\d{3})?|(?:\d{3}\s+)?(?:forbidden|not found|bad gateway|service unavailable|internal server error)|bloqueado|something went wrong|p[aá]gina n[aã]o encontrada)(?:\s*[-|:]\s*mercado\s*(?:livre|libre))?[.!]?$/i.test(title) ||
    /robot check|captcha|access denied|acesso negado|verifique que voc[eê]|sorry.{0,10}something went wrong/i.test(title);
}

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
  "mercadolivre.com",
  "www.mercadolivre.com",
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
  "s.shopee.com.br",
  "aliexpress.com",
  "www.aliexpress.com",
  "pt.aliexpress.com",
  "a.aliexpress.com",
  "lojasrenner.com.br",
  "www.lojasrenner.com.br",
  "havaianas.com.br",
  "www.havaianas.com.br",
  "tf.com.br",
  "www.tf.com.br",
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
  if (/(?:^|\.)mercadolivre\.com(?:\.br)?$/.test(url.hostname) && !url.searchParams.has("wid")) {
    const wid = new URLSearchParams(url.hash.slice(1)).get("wid");
    if (wid && /^MLB\d{6,18}$/i.test(wid)) url.searchParams.set("wid", wid.toUpperCase());
  }
  url.hash = "";
  const shopee = shopeeProductIds(url);
  if (shopee) {
    url.hostname = "shopee.com.br";
    url.pathname = `/product/${shopee.shopId}/${shopee.itemId}`;
    url.search = "";
  }
  return url;
}
export function shopeeProductIds(
  value: string | URL,
): { shopId: string; itemId: string } | null {
  const url = typeof value === "string" ? new URL(value) : value;
  if (!["shopee.com.br", "www.shopee.com.br"].includes(url.hostname))
    return null;
  const match =
    url.pathname.match(/^\/product\/(\d{1,18})\/(\d{1,18})(?:\/|$)/) ||
    url.pathname.match(/-i\.(\d{1,18})\.(\d{1,18})(?:\/|$)/);
  return match ? { shopId: match[1], itemId: match[2] } : null;
}
export function parseShopeeItem(
  payload: unknown,
  url: string,
): ProductMetadata | null {
  const ids = shopeeProductIds(url);
  const root = object(payload);
  const item = object(root?.data);
  if (
    !ids ||
    !item ||
    root?.error ||
    String(item.shopid) !== ids.shopId ||
    String(item.itemid) !== ids.itemId
  )
    return null;
  const description =
    typeof item.name === "string"
      ? item.name.replace(/\s+/g, " ").trim().slice(0, 200)
      : "";
  const candidates = [
    item.image,
    ...(Array.isArray(item.images) ? item.images : []),
  ];
  const image =
    candidates
      .filter((v): v is string => typeof v === "string")
      .map(
        (v) =>
          productImage(v) ||
          (/^[a-zA-Z0-9_-]{10,200}$/.test(v)
            ? `https://down-br.img.susercontent.com/file/${v}`
            : null),
      )
      .find(Boolean) || null;
  const currency = item.currency === "BRL" ? "BRL" : null;
  const raw = item.price ?? item.price_min;
  const price =
    currency && typeof raw === "number" ? parsePrice(raw / 100000) : null;
  return description || image
    ? {
        description,
        image_url: image,
        price,
        currency: price !== null ? currency : null,
        url,
        checked_at: new Date().toISOString(),
      }
    : null;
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
function imageValues(value: unknown, depth = 0): string[] {
  if (depth > 10) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value))
    return value.slice(0, 32).flatMap((v) => imageValues(v, depth + 1));
  const node = object(value);
  return node ? imageValues(node.url || node.contentUrl, depth + 1) : [];
}
function structuredImages(value: unknown, depth = 0): string[] {
  if (depth > 10) return [];
  if (Array.isArray(value))
    return value.slice(0, 32).flatMap((v) => structuredImages(v, depth + 1));
  const node = object(value);
  if (!node) return [];
  return [
    ...imageValues(node.image),
    ...imageValues(node.primaryImageOfPage),
    ...["@graph", "mainEntity"].flatMap((key) =>
      structuredImages(node[key], depth + 1),
    ),
  ].slice(0, 32);
}
export function parseProduct(
  html: string,
  url: string,
  now = new Date(),
): ProductMetadata {
  const $ = load(html);
  let node: Record<string, unknown> | null = null;
  const documents: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const document = JSON.parse($(el).text());
      if (!node) node = productNode(document);
      if (documents.length < 32) documents.push(document);
    } catch {
      /* A page may contain other malformed metadata blocks. */
    }
  });
  const p = object(node);
  const rawOffers = p?.offers;
  const offer = object(Array.isArray(rawOffers) ? rawOffers[0] : rawOffers);
  const metadata = new Map<string, string[]>();
  $("meta").each((_, el) => {
    const key = (
      $(el).attr("property") ||
      $(el).attr("name") ||
      $(el).attr("itemprop") ||
      ""
    )
      .trim()
      .toLowerCase();
    const value = $(el).attr("content")?.trim();
    if (key && value) metadata.set(key, [...(metadata.get(key) || []), value]);
  });
  const meta = (key: string) => metadata.get(key)?.[0] || "";
  const clean = (v: string) => v.replace(/\s+/g, " ").trim();
  let title = clean(
    typeof p?.name === "string"
      ? p.name
      : $("#productTitle").first().text() ||
          $("h1.ui-pdp-title").first().text() ||
          $('h1[itemprop="name"], .vtex-store-components-3-x-productBrand')
            .first()
            .text() ||
          meta("og:title") ||
          meta("twitter:title") ||
          $("title").text(),
  ).slice(0, 200);
  const blocked = isProductErrorTitle(title);
  if (blocked) title = "";
  const currencyValue = String(
    offer?.priceCurrency ||
      object(offer?.priceSpecification)?.priceCurrency ||
      meta("product:price:currency") ||
      meta("og:price:currency") ||
      meta("pricecurrency") ||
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
      meta("price"),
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
    price =
      [
        amazon,
        fraction ? `${fraction},${cents || "00"}` : "",
        $(".vtex-product-price-1-x-sellingPriceValue").first().text(),
      ]
        .map(parsePrice)
        .find((v) => v !== null) ?? null;
  }
  if (price !== null && !currency) {
    const host = new URL(url).hostname;
    currency = host.endsWith(".com.br")
      ? "BRL"
      : host === "amazon.com" || host === "www.amazon.com"
        ? "USD"
        : null;
  }
  if (!currency || blocked) price = null;
  const mainImages: string[] = [];
  $(
    '#landingImage, #imgTagWrapperId img, .ui-pdp-gallery__figure img, img[itemprop="image"], .vtex-store-components-3-x-productImageTag',
  ).each((_, el) => {
    for (const attr of ["data-old-hires", "data-src", "data-lazy-src", "src"]) {
      const v = $(el).attr(attr);
      if (v) mainImages.push(v);
    }
    const srcset = $(el).attr("srcset");
    if (srcset)
      mainImages.push(
        ...srcset
          .split(",")
          .reverse()
          .map((v) => v.trim().replace(/\s+\d+(?:\.\d+)?[wx]$/, "")),
      );
    try {
      const dynamic = object(
        JSON.parse($(el).attr("data-a-dynamic-image") || "null"),
      );
      if (dynamic) mainImages.push(...Object.keys(dynamic));
    } catch {
      /* Optional image metadata. */
    }
  });
  const image =
    [
      ...imageValues(p?.image),
      ...(metadata.get("og:image:secure_url") || []),
      ...(metadata.get("og:image") || []),
      ...(metadata.get("og:image:url") || []),
      ...(metadata.get("twitter:image") || []),
      ...(metadata.get("twitter:image:src") || []),
      ...(metadata.get("image") || []),
      ...$('link[rel="image_src"]')
        .map((_, el) => $(el).attr("href") || "")
        .get(),
      ...mainImages,
      ...documents.flatMap((d) => structuredImages(d)),
    ]
      .filter((v): v is string => typeof v === "string")
      .map((v) => productImage(v, url))
      .find((v) => v !== null) ?? null;
  if (!title && !image)
    throw new ProductExtractionError(
      "A página não disponibilizou nome nem imagem do produto. Você pode preencher o nome manualmente.",
    );
  return {
    description: title,
    image_url: image,
    price,
    currency: price !== null ? currency : null,
    url,
    checked_at: now.toISOString(),
  };
}
export function parseProductPreview(
  html: string,
  url: string,
  status = 200,
): ProductMetadata {
  const product = parseProduct(html, url);
  if (status < 200 || status >= 300) {
    if (product.image_url)
      return { ...product, description: "", price: null, currency: null };
    throw new ProductExtractionError(
      "A loja bloqueou a consulta e não forneceu uma imagem de prévia. Preencha o nome manualmente.",
    );
  }
  return product;
}
