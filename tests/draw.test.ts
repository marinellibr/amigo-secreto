import { test } from "node:test";
import assert from "node:assert/strict";
import { circleDraw } from "../lib/draw";
import { giftSchema } from "../lib/validation";
for (const n of [2, 3, 11, 100])
  test(`Sorteio circular mantém bijeção para ${n} pessoas em 500 execuções`, () => {
    const ids = Array.from({ length: n }, (_, i) => String(i));
    for (let i = 0; i < 500; i++) {
      const a = circleDraw(ids);
      assert.equal(a.length, n);
      assert.equal(new Set(a.map((x) => x.giver)).size, n);
      assert.equal(new Set(a.map((x) => x.recipient)).size, n);
      assert.ok(a.every((x) => x.giver !== x.recipient));
      assert.deepEqual(
        [...new Set(a.map((x) => x.recipient))].sort(),
        [...ids].sort(),
      );
    }
  });
test("Rejeita menos de dois e IDs repetidos", () => {
  assert.throws(() => circleDraw(["a"]));
  assert.throws(() => circleDraw(["a", "a"]));
});
test("Presentes exigem descrição e links seguros", () => {
  assert.ok(
    giftSchema.safeParse({
      description: "Livro",
      url: "https://example.com/livro",
    }).success,
  );
  assert.ok(giftSchema.safeParse({ description: "Livro", url: "" }).success);
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,x",
    "ftp://site.com",
  ])
    assert.equal(
      giftSchema.safeParse({ description: "Livro", url }).success,
      false,
    );
  assert.equal(
    giftSchema.safeParse({ description: " ", url: "" }).success,
    false,
  );
});
