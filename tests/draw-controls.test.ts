import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { DrawControls } from "../app/draw-controls";

test("Cancelar fica abaixo de refazer; cada ação exige só uma confirmação", async () => {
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
  const container = document.getElementById("root")!;
  const root = createRoot(container);
  const actions: string[] = [];
  const confirmations: string[] = [];
  let accepted = true;
  dom.window.confirm = (message) => {
    confirmations.push(message ?? "");
    return accepted;
  };
  const props = {
    hasDraw: true,
    active: true,
    participantCount: 11,
    revealed: 3,
    pending: false,
    onAction: (kind: "draw" | "draw-cancel") => actions.push(kind),
  };
  try {
    await act(async () => root.render(createElement(DrawControls, props)));
    let buttons = Array.from(container.querySelectorAll("button"));
    assert.equal(buttons[0].textContent, "Refazer sorteio");
    assert.equal(buttons[1].textContent, "Cancelar sorteio");
    const click = async (index: number) =>
      act(async () => {
        buttons[index].dispatchEvent(
          new dom.window.MouseEvent("click", { bubbles: true }),
        );
      });
    await click(0);
    assert.equal(confirmations.length, 1);
    assert.deepEqual(actions, ["draw"]);
    assert.ok(confirmations[0].includes("3 pessoa"));
    await click(1);
    assert.equal(confirmations.length, 2);
    assert.deepEqual(actions, ["draw", "draw-cancel"]);
    accepted = false;
    await click(0);
    await click(1);
    assert.equal(actions.length, 2);
    assert.equal(container.querySelector("input"), null);
    await act(async () =>
      root.render(createElement(DrawControls, { ...props, active: false })),
    );
    buttons = Array.from(container.querySelectorAll("button"));
    assert.equal(buttons[1].disabled, true);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
