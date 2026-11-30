import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { GiftDetails } from "../app/gift-details";

test("Abrir e renderizar presentes mostra somente dados salvos, sem buscar metadados", async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
  );
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root")!);
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    throw new Error("Listas não devem extrair metadados");
  };
  const gift = {
    id: "gift",
    participant_id: "person",
    description: "Presente salvo",
    url: "https://havaianas.com.br/products/teste",
    price: 89.9,
    currency: "BRL",
    image_url: null,
  };
  try {
    await act(async () => root.render(createElement(GiftDetails, { gift })));
    assert.match(document.body.textContent!, /Presente salvo/);
    assert.match(document.body.textContent!, /89,90/);
    assert.equal(document.querySelector("button"), null);
    assert.equal(requests, 0);
    await act(async () =>
      root.render(
        createElement(GiftDetails, {
          gift: {
            ...gift,
            image_url: "https://cdn.shopify.com/foto-salva.jpg",
          },
        }),
      ),
    );
    assert.equal(
      document.querySelector("img")?.getAttribute("src"),
      "https://cdn.shopify.com/foto-salva.jpg",
    );
    assert.equal(requests, 0);
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
    dom.window.close();
  }
});
