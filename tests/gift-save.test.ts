import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareGiftSave } from "../lib/gift-save";
import { giftDraftSchema } from "../lib/validation";
import type { ProductMetadata } from "../lib/product";

const product: ProductMetadata = {
  description: "Nome da loja",
  image_url: "https://cdn.shopify.com/foto.jpg",
  price: 49.9,
  currency: "BRL",
  url: "https://havaianas.com.br/products/teste",
  checked_at: "2026-01-01T00:00:00.000Z",
};
test("Salvar um link aguarda a extração e inclui foto e preço na gravação", async () => {
  const draft = giftDraftSchema.parse({
    description: "Nome informado",
    url: product.url,
  });
  let complete!: (p: ProductMetadata) => void;
  let settled = false;
  const saving = prepareGiftSave(
    draft,
    null,
    true,
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  saving.then(() => {
    settled = true;
  });
  await Promise.resolve();
  assert.equal(settled, false);
  complete(product);
  const saved = await saving;
  assert.equal(saved.fields.description, "Nome informado");
  assert.equal(saved.fields.image_url, product.image_url);
  assert.equal(saved.fields.price, 49.9);
  assert.equal(saved.fields.price_checked_at, product.checked_at);
});
test("O servidor também preenche um nome ausente com o nome extraído", async () => {
  const saved = await prepareGiftSave(
    giftDraftSchema.parse({ description: "", url: product.url }),
    null,
    true,
    async () => product,
  );
  assert.equal(saved.fields.description, product.description);
});
test("Editar um item sem foto salva a foto encontrada, preservando preço e data anteriores", async () => {
  const previous = {
    url: product.url,
    image_url: null,
    price: 89.9,
    currency: "BRL",
    price_checked_at: "2025-12-01T00:00:00.000Z",
  };
  const saved = await prepareGiftSave(
    giftDraftSchema.parse({ description: "Nome manual", url: product.url }),
    previous,
    true,
    async () => ({ ...product, price: null, currency: null }),
  );
  assert.equal(saved.fields.price, 89.9);
  assert.equal(saved.fields.price_checked_at, previous.price_checked_at);
  assert.equal(saved.fields.image_url, product.image_url);
});
test("Uma falha na loja mantém os dados manuais e é informada ao usuário", async () => {
  const saved = await prepareGiftSave(
    giftDraftSchema.parse({
      description: "Nome manual",
      url: product.url,
      price: 89.9,
      currency: "BRL",
    }),
    null,
    true,
    async () => {
      throw new Error("Loja indisponível");
    },
  );
  assert.equal(saved.fields.description, "Nome manual");
  assert.equal(saved.fields.price, 89.9);
  assert.equal(saved.fields.image_url, null);
  assert.ok(saved.warning);
});
test("Remover foto/preço explicitamente não dispara outra busca ao salvar", async () => {
  let called = false;
  const saved = await prepareGiftSave(
    giftDraftSchema.parse({
      description: "Nome manual",
      url: product.url,
      image_url: null,
      price: null,
      currency: null,
    }),
    null,
    false,
    async () => {
      called = true;
      return product;
    },
  );
  assert.equal(called, false);
  assert.equal(saved.fields.image_url, null);
  assert.equal(saved.fields.price, null);
});
test("Editar somente o nome de um presente completo não consulta a loja", async () => {
  let called = false;
  const previous = {
    url: product.url,
    image_url: product.image_url,
    price: 49.9,
    currency: "BRL",
    price_checked_at: product.checked_at,
  };
  const saved = await prepareGiftSave(
    giftDraftSchema.parse({ description: "Outro nome", url: product.url }),
    previous,
    true,
    async () => {
      called = true;
      return product;
    },
  );
  assert.equal(called, false);
  assert.equal(saved.fields.image_url, product.image_url);
  assert.equal(saved.fields.price, 49.9);
});
