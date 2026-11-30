import { test } from "node:test";
import assert from "node:assert/strict";
import { ProductMetadataCache } from "../lib/product-cache";
test("Compartilha consultas simultâneas; uma falha permite nova busca ao salvar", async () => {
  let now = 1000,
    calls = 0;
  const cache = new ProductMetadataCache(() => now);
  const data = {
    description: "Produto",
    image_url: null,
    price: null,
    currency: null,
    url: "https://havaianas.com.br/products/teste",
    checked_at: new Date().toISOString(),
  };
  const loader = async () => {
    calls++;
    return data;
  };
  await Promise.all([
    cache.load("success", loader),
    cache.load("success", loader),
  ]);
  assert.equal(calls, 1);
  await cache.load("success", loader, true);
  assert.equal(calls, 2);
  const fail = async () => {
    calls++;
    throw new Error("Loja indisponível");
  };
  await assert.rejects(cache.load("fail", fail));
  await assert.rejects(cache.load("fail", fail));
  assert.equal(calls, 4);
  now += 60001;
  await assert.rejects(cache.load("fail", fail));
  assert.equal(calls, 5);
});
