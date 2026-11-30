import { test, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AxeBuilder from "@axe-core/playwright";
import { DrawResult } from "../../app/draw-result";

test("Destaque revelado: acessibilidade e layout sem alterar o sorteio real", async ({
  page,
}) => {
  await page.goto("/");
  const css = await page.evaluate(() =>
    Array.from(document.styleSheets)
      .map((s) =>
        Array.from(s.cssRules)
          .map((r) => r.cssText)
          .join("\n"),
      )
      .join("\n"),
  );
  const markup = renderToStaticMarkup(
    createElement(DrawResult, {
      recipient: {
        name: "Participante com nome composto",
        participant_id: "fixture-recipient",
      },
      gifts: [
        {
          id: "fixture-gift",
          participant_id: "fixture-recipient",
          description:
            "Livro de ficção com descrição longa para conferir a leitura no celular",
          url: "https://example.com/livro",
          price: 59.9,
          currency: "BRL",
        },
      ],
      active: true,
      hasDraw: true,
      pending: false,
      onReveal: () => {},
    }),
  );
  await page.setContent(
    `<!doctype html><html lang="pt-BR"><head><title>Teste do destaque</title><style>${css}</style></head><body><main class="content"><h1>Meu painel</h1>${markup}</main></body></html>`,
  );
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator(".recipient-suggestions")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations.map((v) => v.id)).toEqual([]);
});
