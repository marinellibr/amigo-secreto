import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { DrawResult } from "../app/draw-result";

test("Destaca por ID após revelar; permite esconder sugestões e resultado sem novo sorteio", async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: "https://app.example/" },
  );
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = await import("react-dom/client");
  const container = document.getElementById("root")!;
  const root = createRoot(container);
  let reveals = 0;
  const gifts = [
    {
      id: "gift-a",
      participant_id: "person-a",
      description: "Livro da pessoa sorteada",
      url: "https://www.amazon.com.br/dp/exemplo",
      price: 59.9,
      currency: "BRL",
    },
    {
      id: "gift-b",
      participant_id: "person-b",
      description: "Presente de outra pessoa",
      url: null,
    },
  ];
  const props = {
    gifts,
    active: true,
    hasDraw: true,
    pending: false,
    onReveal: () => {
      reveals++;
    },
  };
  const button = (label: string) => {
    const el = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === label,
    );
    assert.ok(el, `Botão não encontrado: ${label}`);
    return el;
  };
  const click = async (label: string) => {
    await act(async () => {
      button(label).dispatchEvent(
        new dom.window.MouseEvent("click", { bubbles: true }),
      );
    });
  };
  try {
    await act(async () =>
      root.render(createElement(DrawResult, { ...props, recipient: null })),
    );
    assert.equal(container.querySelector(".recipient-suggestions"), null);
    assert.equal(container.querySelector(".recipient-name"), null);
    await click("Revelar meu amigo secreto");
    assert.equal(reveals, 1);
    await act(async () =>
      root.render(
        createElement(DrawResult, {
          ...props,
          recipient: { name: "Nome composto", participant_id: "person-a" },
        }),
      ),
    );
    const section = container.querySelector(".recipient-suggestions")!;
    assert.match(section.textContent!, /Sugestões de Nome composto/);
    assert.match(section.textContent!, /Livro da pessoa sorteada/);
    assert.doesNotMatch(section.textContent!, /Presente de outra pessoa/);
    assert.equal(
      section.querySelector("a")?.getAttribute("rel"),
      "noopener noreferrer",
    );
    await click("Esconder sugestões");
    assert.equal(container.querySelector(".recipient-suggestions"), null);
    assert.ok(container.querySelector(".recipient-name"));
    await click("Mostrar sugestões");
    assert.ok(container.querySelector(".recipient-suggestions"));
    await click("Esconder resultado");
    assert.equal(container.querySelector(".recipient-name"), null);
    assert.equal(container.querySelector(".recipient-suggestions"), null);
    await click("Mostrar resultado");
    assert.ok(container.querySelector(".recipient-suggestions"));
    assert.equal(reveals, 1);
    await act(async () =>
      root.render(
        createElement(DrawResult, {
          ...props,
          recipient: { name: "Sem lista", participant_id: "person-c" },
        }),
      ),
    );
    assert.match(
      container.querySelector(".recipient-suggestions")!.textContent!,
      /Esta pessoa ainda não adicionou sugestões/,
    );
    await act(async () =>
      root.render(
        createElement(DrawResult, {
          ...props,
          active: false,
          recipient: { name: "Resultado antigo", participant_id: "person-a" },
        }),
      ),
    );
    assert.equal(container.querySelector(".recipient-suggestions"), null);
    assert.equal(container.querySelector(".recipient-name"), null);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
