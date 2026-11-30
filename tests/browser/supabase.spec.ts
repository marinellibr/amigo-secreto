import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Administrador: login real, sessão persistente, painel responsivo e logout", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.RUN_SUPABASE_SMOKE !== "1",
    "Requer Supabase real e administrador provisionado.",
  );
  await page.goto("/");
  await page
    .getByLabel("Seu nome", { exact: true })
    .selectOption({ label: "Luiz" });
  await page
    .getByLabel("Sua senha", { exact: true })
    .fill(process.env.ADMIN_INITIAL_PASSWORD!);
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().endsWith("/api/auth") && r.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Entrar com minha senha" }).click(),
  ]);
  const passwordField = page.getByLabel("Sua senha", { exact: true });
  if (await passwordField.isVisible()) await passwordField.fill("");
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { name: "Meu painel", exact: true }),
  ).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    accessibility.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  for (const [name, initials] of [
    ["Luiz", "LU"],
    ["Maria Eduarda", "ME"],
    ["Antônio Carlos", "AC"],
    ["Junior", "JR"],
  ]) {
    await expect(
      page
        .locator(".person summary")
        .filter({ hasText: name })
        .locator(".avatar"),
    ).toHaveText(initials);
  }
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Meu painel", exact: true }),
  ).toBeVisible();
  const state = await page.context().storageState();
  expect(
    state.cookies.some(
      (c) => c.name.includes("auth-token") && c.expires > Date.now() / 1000,
    ),
  ).toBe(true);
  const reopened = await browser.newContext({ storageState: state });
  try {
    const reopenedPage = await reopened.newPage();
    await reopenedPage.goto("http://127.0.0.1:3000/dashboard");
    await expect(
      reopenedPage.getByRole("heading", { name: "Meu painel", exact: true }),
    ).toBeVisible();
  } finally {
    await reopened.close();
  }
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .locator("#description")
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(16);
    if (width === 390 || width === 1440)
      await page.screenshot({
        path: `/tmp/amigo-dashboard-${width}.png`,
        fullPage: true,
        mask: [page.locator(".recipient-name")],
      });
  }
  // Isolate retail responses: fixtures are preview-only and are never saved to Supabase.
  await page.route("**/api/action", async (route) => {
    const body = route.request().postDataJSON();
    if (body.action !== "gift-extract") return route.continue();
    if (String(body.url).includes("mercadolivre"))
      return route.fulfill({
        status: 422,
        json: {
          error:
            "A loja bloqueou a consulta automática. Preencha o nome manualmente.",
        },
      });
    return route.fulfill({
      json: {
        product: {
          description: "Livro de exemplo para teste",
          image_url: null,
          price: 59.9,
          currency: "BRL",
          url: body.url,
          checked_at: new Date().toISOString(),
        },
      },
    });
  });
  await page.locator("#url").fill("https://www.amazon.com.br/dp/TESTE");
  await expect(page.locator("#description")).toHaveValue(
    "Livro de exemplo para teste",
  );
  await expect(page.locator(".product-preview")).toContainText("59,90");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.locator("#description").fill("Meu nome personalizado");
  await page.locator("#url").fill("https://www.amazon.com.br/dp/OUTRO");
  await expect(page.locator("#product-notice")).toContainText(
    "Dados encontrados",
  );
  await expect(page.locator("#description")).toHaveValue(
    "Meu nome personalizado",
  );
  await page
    .locator("#url")
    .fill("https://www.mercadolivre.com.br/produto-teste");
  await expect(page.locator("#product-notice")).toContainText(
    "Preencha o nome manualmente",
  );
  await expect(page.locator("#description")).toHaveValue(
    "Meu nome personalizado",
  );
  await expect(page.locator(".product-preview")).toHaveCount(0);
  await page.locator("#url").fill("");
  await page.locator("#description").fill("");
  await page.unroute("**/api/action");
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Administração", exact: true }),
  ).toBeVisible();
  const adminAccessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    adminAccessibility.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
  const drawButton = page.getByRole("button", {
    name: /^(Refazer sorteio|Realizar sorteio)$/,
  });
  const cancelButton = page.getByRole("button", {
    name: "Cancelar sorteio",
    exact: true,
  });
  const drawBounds = await drawButton.boundingBox();
  const cancelBounds = await cancelButton.boundingBox();
  expect(cancelBounds!.y).toBeGreaterThanOrEqual(
    drawBounds!.y + drawBounds!.height,
  );
  let confirmations = 0;
  page.once("dialog", async (dialog) => {
    confirmations++;
    await dialog.dismiss();
  });
  await drawButton.click();
  expect(confirmations).toBe(1);
  await expect(page.locator('input[name="confirmation"]')).toHaveCount(0);
  await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByRole("button", { name: "Sair", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/$/);
});
