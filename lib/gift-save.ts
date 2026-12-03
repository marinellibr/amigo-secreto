import { giftSchema, type GiftDraft } from "./validation";
import type { ProductMetadata } from "./product";

export type SavedGift = {
  url: string | null;
  image_url: string | null;
  price: number | null;
  currency: string | null;
  price_checked_at: string | null;
};
export async function prepareGiftSave(
  draft: GiftDraft,
  previous: SavedGift | null,
  importProduct: boolean,
  extract: (url: string) => Promise<ProductMetadata>,
  now = new Date(),
) {
  const sameLink = previous?.url === draft.url;
  const existing = sameLink ? previous : null;
  let image =
    draft.image_url === undefined
      ? (existing?.image_url ?? null)
      : draft.image_url;
  let price =
    draft.price === undefined ? (existing?.price ?? null) : draft.price;
  let currency =
    draft.currency === undefined
      ? (existing?.currency ?? null)
      : draft.currency;
  let product: ProductMetadata | null = null;
  let failed = false;
  if (importProduct && draft.url && (!previous || !sameLink || !image)) {
    try {
      product = await extract(draft.url);
    } catch {
      failed = true;
    }
  }
  image = image ?? product?.image_url ?? null;
  if (price == null && product?.price != null) {
    price = product.price;
    currency = product.currency;
  }
  const fields = giftSchema.parse({
    ...draft,
    description: draft.description || product?.description || "",
    image_url: image,
    price,
    currency: price != null ? currency : null,
  });
  const checked =
    fields.price == null
      ? null
      : existing &&
          Number(existing.price) === fields.price &&
          existing.currency === fields.currency
        ? existing.price_checked_at
        : product?.price === fields.price &&
            product.currency === fields.currency
          ? product.checked_at
          : now.toISOString();
  const warning =
    importProduct && draft.url && !image
      ? failed
        ? "Não foi possível buscar os dados na loja. O presente foi salvo com as informações que você preencheu."
        : "A loja não forneceu uma foto do produto."
      : undefined;
  return { fields: { ...fields, price_checked_at: checked }, warning };
}
