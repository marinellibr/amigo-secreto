import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { GiftForm } from "../app/gift-form";

test("Buscar imagem de presente existente preserva nome e preço informados", async () => {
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
  let calls = 0;
  let saved: Record<string, unknown> | undefined;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({
      product: {
        description: "",
        image_url: "https://cdn.shopify.com/foto.jpg",
        price: null,
        currency: null,
      },
    });
  };
  try {
    await act(async () => {
      root.render(
        createElement(GiftForm, {
          editing: {
            id: "gift",
            participant_id: "owner",
            description: "Nome manual",
            url: "https://havaianas.com.br/products/exemplo",
            price: 89.9,
            currency: "BRL",
            image_url: null,
          },
          pending: false,
          onCancel: () => {},
          onSave: (body) => {
            saved = body;
          },
        }),
      );
    });
    await act(async () => {
      const button = Array.from(document.querySelectorAll("button")).find(
        (b) => b.textContent === "Tentar preencher pelo link",
      )!;
      button.dispatchEvent(
        new dom.window.MouseEvent("click", { bubbles: true }),
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    });
    assert.equal(calls, 1);
    assert.equal(
      (document.querySelector("#description") as HTMLInputElement).value,
      "Nome manual",
    );
    assert.equal(
      document.querySelector("img")?.getAttribute("src"),
      "https://cdn.shopify.com/foto.jpg",
    );
    assert.match(
      document.querySelector(".product-price")!.textContent!,
      /89,90/,
    );
    await act(async () => {
      document
        .querySelector("form")!
        .dispatchEvent(
          new dom.window.Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    assert.equal(saved?.price, 89.9);
    assert.equal(saved?.description, "Nome manual");
    assert.equal(saved?.image_url, "https://cdn.shopify.com/foto.jpg");
  } finally {
    await act(async () => root.unmount());
    globalThis.fetch = originalFetch;
    dom.window.close();
  }
});
