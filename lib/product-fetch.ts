import "server-only";
import { serverFetch } from "./transport";
import {
  parseProductPreview,
  productUrl,
  ProductExtractionError,
} from "./product";

export async function extractProduct(rawUrl: string) {
  let url = productUrl(rawUrl);
  const signal = AbortSignal.timeout(10000);
  for (let redirects = 0; redirects < 5; redirects++) {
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
    const reader = response.body?.getReader();
    if (!reader)
      throw new ProductExtractionError("A página não forneceu conteúdo.");
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const remaining = 2_000_000 - size;
        chunks.push(value.subarray(0, remaining));
        size += Math.min(value.byteLength, remaining);
        if (size >= 2_000_000) {
          await reader.cancel();
          break; // Read metadata from the bounded prefix; never buffer an entire oversized page.
        }
      }
    } finally {
      reader.releaseLock();
    }
    const html = Buffer.concat(chunks).toString("utf8");
    return parseProductPreview(html, url.href, response.status);
  }
  throw new ProductExtractionError(
    "A loja fez muitos redirecionamentos. Use o link direto do produto.",
  );
}
