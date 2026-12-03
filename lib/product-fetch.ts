import "server-only";
import { serverFetch } from "./transport";
import { extractProductWithFetch } from "./product-extractor";

export function extractProduct(rawUrl: string) {
  return extractProductWithFetch(rawUrl, serverFetch);
}
