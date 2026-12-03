import { load } from "cheerio";
import { isProductErrorTitle, parsePrice, productImage, productUrl, type ProductMetadata } from "./product";

const hosts = new Set([
  "meli.la", "mercadolivre.com", "www.mercadolivre.com",
  "mercadolivre.com.br", "www.mercadolivre.com.br",
  "produto.mercadolivre.com.br", "click.mercadolivre.com.br",
]);
export function isMercadoLivre(url: URL) {
  return hosts.has(url.hostname);
}

export function parseMercadoLivreSocial(html: string, url: URL): ProductMetadata | null {
  if (!isMercadoLivre(url)) return null;
  const $ = load(html);
  const values = new Map<string, string[]>();
  $("meta").each((_, element) => {
    const key = ($(element).attr("property") || $(element).attr("name") || "").trim().toLowerCase();
    const content = $(element).attr("content")?.trim();
    if (content) values.set(key, [...(values.get(key) || []), content]);
  });
  const title = [...(values.get("og:title") || []), ...(values.get("twitter:title") || [])]
    .map(value => value.replace(/\s+/g, " ").trim().slice(0, 200))
    .find(value => value && !isProductErrorTitle(value) && !/^(?:mercado\s*(?:livre|libre)(?:\s*[-|:].*)?|indispon[ií]vel)$/i.test(value));
  const image = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"]
    .flatMap(key => values.get(key) || [])
    .map(value => productImage(value, url.href))
    .find(value => {
      if (!value) return false;
      const photo = new URL(value);
      // Verification/login pages share a Mercado Livre logo. Only accept a
      // real product photo as evidence for a social title on an error page.
      return /(?:^|\.)mlstatic\.com$/.test(photo.hostname) && /^\/D_(?:NQ|Q)_/.test(photo.pathname);
    });
  if (!title || !image) return null;
  return {
    description: title, image_url: image, price: null, currency: null,
    url: url.href, checked_at: new Date().toISOString(),
  };
}

export function mercadoLivreIds(url: URL): { item: string | null; catalog: string | null } {
  if (!isMercadoLivre(url)) return { item: null, catalog: null };
  // /up/MLBU is a user product, not a catalog product. Its seller's item
  // can be supplied in wid or pdp_filters; never send MLBU to /products.
  const query = [url.searchParams.get("wid"), url.searchParams.get("item_id"),
    url.searchParams.get("pdp_filters")?.match(/(?:^|[|,])item_id:(MLB\d+)(?:$|[|,])/i)?.[1]];
  const direct = url.pathname.match(/^\/MLB-?(\d{6,18})(?:[-/]|$)/i);
  const item = query.find(v => v && /^MLB\d{6,18}$/i.test(v)) || (direct ? `MLB${direct[1]}` : null);
  const catalog = url.pathname.match(/\/p\/(MLB\d{6,18})(?:\/|$)/i)?.[1] || null;
  return { item: item?.toUpperCase() || null, catalog: catalog?.toUpperCase() || null };
}

export function mercadoLivreRedirect(html: string, from: URL): URL | null {
  if (!isMercadoLivre(from)) return null;
  const $ = load(html);
  const candidates: string[] = [];
  $('meta[http-equiv]').each((_, el) => {
    if ($(el).attr("http-equiv")?.toLowerCase() === "refresh") {
      const match = $(el).attr("content")?.match(/^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*(.*?)\s*$/i);
      if (match) candidates.push(match[1].replace(/^(['"])(.*)\1$/, "$2"));
    }
  });
  // Read literal navigations only. Never execute scripts from a store page.
  $("script:not([src])").each((_, el) => {
    for (const match of $(el).text().matchAll(/(?:window\.)?location(?:\.href\s*=\s*|\s*=\s*|\.(?:replace|assign)\(\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g)) {
      try {
        const literal = match[1];
        candidates.push(literal.startsWith('"') ? JSON.parse(literal) :
          literal.slice(1, -1).replace(/\\([/'\\])/g, "$1"));
      } catch { /* Not a static URL. */ }
    }
  });
  const sourceIds = mercadoLivreIds(from);
  const landing = !sourceIds.item && !sourceIds.catalog && !/\/up\/MLBU\d+/i.test(from.pathname);
  for (const candidate of landing ? [$("link[rel='canonical']").attr("href"), $("meta[property='og:url']").attr("content")] : []) {
    if (!candidate) continue;
    try { const u = new URL(candidate, from); const ids = mercadoLivreIds(u);
      if (ids.item || ids.catalog) candidates.push(candidate);
    } catch { /* Invalid destination. */ }
  }
  for (const candidate of candidates) {
    try {
      const target = productUrl(new URL(candidate, from).href);
      if (isMercadoLivre(target) && target.href !== from.href) return target;
    } catch { /* Keep the same HTTPS/host checks as HTTP redirects. */ }
  }
  return null;
}

export function parseMercadoLivreApi(payload: unknown, url: URL): ProductMetadata | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  const ids = mercadoLivreIds(url);
  const expected = ids.item || ids.catalog;
  if (!expected || p.error || p.id !== expected) return null;
  const description = typeof p.title === "string" ? p.title.replace(/\s+/g, " ").trim().slice(0, 200) :
    typeof p.name === "string" ? p.name.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  const pictures = Array.isArray(p.pictures) ? p.pictures : [];
  const image = [...pictures.flatMap(v => v && typeof v === "object" ? [v.secure_url, v.url] : []), p.secure_thumbnail, p.thumbnail]
    .filter((v): v is string => typeof v === "string")
    .map(v => productImage(v)).find(Boolean) || null;
  const price = ids.item && p.currency_id === "BRL" ? parsePrice(p.price) : null;
  return description || image ? {
    description, image_url: image, price, currency: price !== null ? "BRL" : null,
    url: url.href, checked_at: new Date().toISOString(),
  } : null;
}
