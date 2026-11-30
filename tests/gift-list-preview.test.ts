import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { GiftPreview } from "../app/gift-preview";

test("Busca foto na lista visível, preserva dados salvos e permite repetir uma falha", async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
  );
  const observers: Array<{ show: () => void }> = [];
  class Observer {
    constructor(
      private callback: (entries: Array<{ isIntersecting: boolean }>) => void,
    ) {
      observers.push(this);
    }
    observe() {}
    disconnect() {}
    show() {
      this.callback([{ isIntersecting: true }]);
    }
  }
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    IntersectionObserver: Observer,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root")!);
  const originalFetch = globalThis.fetch;
  const calls: Array<Record<string, unknown>> = [];
  let success = false;
  globalThis.fetch = async (_, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return success
      ? Response.json({
          product: {
            description: "Nome da loja",
            image_url: "https://cdn.shopify.com/foto.jpg",
            price: 10,
            currency: "BRL",
          },
        })
      : Response.json(
          { error: "A loja bloqueou a consulta." },
          { status: 422 },
        );
  };
  const gift = Object.freeze({
    id: "11111111-1111-4111-8111-111111111111",
    participant_id: "owner",
    description: "Nome com tamanho informado",
    url: "https://havaianas.com.br/products/teste",
    price: 89.9,
    currency: "BRL",
    image_url: null,
  });
  try {
    await act(async () => root.render(createElement(GiftPreview, { gift })));
    assert.equal(
      calls.length,
      0,
      "Não busca itens que ainda não estão visíveis",
    );
    await act(async () => {
      observers[0].show();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].action, "gift-preview");
    assert.equal(calls[0].id, gift.id);
    assert.match(document.body.textContent!, /A loja bloqueou/);
    success = true;
    await act(async () => {
      document
        .querySelector("button")!
        .dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.equal(calls.length, 2);
    assert.equal(calls[1].refresh, true);
    assert.equal(
      document.querySelector("img")?.getAttribute("src"),
      "https://cdn.shopify.com/foto.jpg",
    );
    assert.match(document.body.textContent!, /Nome com tamanho informado/);
    assert.match(document.body.textContent!, /89,90/);
    assert.doesNotMatch(document.body.textContent!, /Nome da loja/);
    assert.equal(
      gift.image_url,
      null,
      "A prévia não altera o registro do participante",
    );
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
    dom.window.close();
  }
});
