import {
  isMercadoLivre,
  mercadoLivreIds,
  mercadoLivreRedirect,
  parseMercadoLivreApi,
  parseMercadoLivreSocial,
} from "./product-mercadolivre";
import {
  parseProductPreview,
  productUrl,
  ProductExtractionError,
  shopeeProductIds,
  parseShopeeItem,
  type ProductMetadata,
} from "./product";

async function readText(response: Response, limit = 2_000_000) {
  const reader = response.body?.getReader();
  if (!reader)
    throw new ProductExtractionError("A página não forneceu conteúdo.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = limit - size;
      chunks.push(value.subarray(0, remaining));
      size += Math.min(remaining, value.byteLength);
      if (size >= limit) {
        await reader.cancel();
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}
async function shopeeFallback(
  url: URL,
  signal: AbortSignal,
  fetcher: typeof fetch,
): Promise<ProductMetadata | null> {
  const ids = shopeeProductIds(url);
  if (!ids || signal.aborted) return null;
  try {
    const endpoint = new URL("https://shopee.com.br/api/v4/item/get");
    endpoint.searchParams.set("shopid", ids.shopId);
    endpoint.searchParams.set("itemid", ids.itemId);
    const response = await fetcher(endpoint, {
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      headers: {
        Accept: "application/json",
        "User-Agent": "AmigoSecreto/1.0 (product preview)",
      },
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.includes("json")
    ) {
      await response.body?.cancel();
      return null;
    }
    return parseShopeeItem(
      JSON.parse(await readText(response, 1_000_000)),
      url.href,
    );
  } catch {
    return null;
  }
}

async function mercadoLivreFallback(
  url: URL,
  signal: AbortSignal,
  fetcher: typeof fetch,
) {
  const ids = mercadoLivreIds(url);
  const path = ids.item ? `items/${ids.item}` : ids.catalog ? `products/${ids.catalog}` : null;
  if (!path || signal.aborted) return null;
  try {
    const response = await fetcher(`https://api.mercadolibre.com/${path}`, {
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(2000)]),
      headers: {
        Accept: "application/json",
        "User-Agent": "AmigoSecreto/1.0 (product preview)",
      },
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("json")) {
      await response.body?.cancel();
      return null;
    }
    return parseMercadoLivreApi(JSON.parse(await readText(response, 1_000_000)), url);
  } catch {
    return null;
  }
}

export async function extractProductWithFetch(
  rawUrl: string,
  fetcher: typeof fetch,
) {
  let url = productUrl(rawUrl);
  const signal = AbortSignal.timeout(10000);
  const checked = new Set<string>();
  let shopee: ProductMetadata | null = null;
  let preview: ProductMetadata | null = null;
  try {
    for (let redirects = 0; redirects < 5; redirects++) {
      const ids = shopeeProductIds(url);
      if (ids && !checked.has(url.href)) {
        checked.add(url.href);
        shopee = await shopeeFallback(url, signal, fetcher);
        if (shopee?.image_url) return shopee;
      }
      // No cookies, auth headers or Supabase transport credentials are forwarded.
      const response = await fetcher(url, {
        redirect: "manual",
        signal,
        headers: {
          "User-Agent": "AmigoSecreto/1.0 (product preview)",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location)
          throw new ProductExtractionError(
            "A loja retornou um redirecionamento inválido.",
          );
        url = productUrl(new URL(location, url).href);
        continue;
      }
      const htmlResponse = /text\/html|application\/xhtml\+xml/i.test(
        response.headers.get("content-type") || "",
      );
      if (!response.ok && !htmlResponse) {
        await response.body?.cancel();
        throw new ProductExtractionError(
          "A loja bloqueou a consulta automática ou o produto não está disponível. Você pode preencher o nome manualmente.",
        );
      }
      if (!htmlResponse) {
        await response.body?.cancel();
        throw new ProductExtractionError(
          "Este link não aponta para uma página de produto.",
        );
      }
      const html = await readText(response);
      const target = response.ok ? mercadoLivreRedirect(html, url) : null;
      if (target) {
        url = target;
        continue;
      }
      const social = parseMercadoLivreSocial(html, url);
      let product: ProductMetadata;
      try {
        product = parseProductPreview(html, url.href, response.status);
      } catch (error) {
        if (!social) throw error;
        product = social;
      }
      if (social)
        product = {
          ...product,
          description: social.description,
          image_url: social.image_url,
        };
      if (isMercadoLivre(url)) {
        if (/^mercado\s*(?:livre|libre)(?:\s*[-|:].*)?$/i.test(product.description))
          product.description = "";
        if (product.image_url && /\/frontend-assets\/|(?:^|[/_-])logo(?:[/_.@-]|$)/i.test(new URL(product.image_url).pathname))
          product.image_url = null;
        if (!product.description && !product.image_url)
          throw new ProductExtractionError(
            "O Mercado Livre não disponibilizou os dados deste produto.",
          );
        preview = product;
        if (!product.image_url || product.price === null) {
          const fallback = await mercadoLivreFallback(url, signal, fetcher);
          if (fallback)
            product = {
              ...product,
              description: product.description || fallback.description,
              image_url: product.image_url || fallback.image_url,
              price: product.price ?? fallback.price,
              currency: product.price !== null ? product.currency : fallback.currency,
            };
        }
      }
      return shopee
        ? {
            ...product,
            description: shopee.description || product.description,
            price: shopee.price ?? product.price,
            currency:
              shopee.price !== null ? shopee.currency : product.currency,
          }
        : product;
    }
    throw new ProductExtractionError(
      "A loja fez muitos redirecionamentos. Use o link direto do produto.",
    );
  } catch (error) {
    if (shopee) return shopee;
    if (isMercadoLivre(url)) {
      const fallback = await mercadoLivreFallback(url, signal, fetcher);
      if (fallback) return fallback;
      if (preview) return preview;
      throw new ProductExtractionError(
        "O Mercado Livre bloqueou a consulta ou não disponibilizou os dados. Tente o link completo do produto; você também pode preencher os dados manualmente.",
      );
    }
    throw error;
  }
}
