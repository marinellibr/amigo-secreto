import "server-only";
import { serverFetch } from "./transport";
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
): Promise<ProductMetadata | null> {
  const ids = shopeeProductIds(url);
  if (!ids || signal.aborted) return null;
  try {
    const endpoint = new URL("https://shopee.com.br/api/v4/item/get");
    endpoint.searchParams.set("shopid", ids.shopId);
    endpoint.searchParams.set("itemid", ids.itemId);
    const response = await serverFetch(endpoint, {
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

export async function extractProduct(rawUrl: string) {
  let url = productUrl(rawUrl);
  const signal = AbortSignal.timeout(10000);
  const checked = new Set<string>();
  let shopee: ProductMetadata | null = null;
  try {
    for (let redirects = 0; redirects < 5; redirects++) {
      const ids = shopeeProductIds(url);
      if (ids && !checked.has(url.href)) {
        checked.add(url.href);
        shopee = await shopeeFallback(url, signal);
        if (shopee?.image_url) return shopee;
      }
      // No cookies, auth headers or Supabase transport credentials are forwarded.
      const response = await serverFetch(url, {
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
      const product = parseProductPreview(
        await readText(response),
        url.href,
        response.status,
      );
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
    throw error;
  }
}
