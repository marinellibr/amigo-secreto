import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { prepareGiftSave } from "../lib/gift-save";
import { giftDraftSchema } from "../lib/validation";
test("Políticas, cadastro, sorteios e presentes no PostgreSQL", async () => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;create function extensions.gen_random_bytes(n integer) returns bytea language sql volatile as $$select decode(md5(random()::text)||md5(random()::text),'hex')$$;`,
  );
  const migration = await readFile(
    new URL("../supabase/migrations/001_initial.sql", import.meta.url),
    "utf8",
  );
  await db.exec(
    migration.replace(
      "create extension if not exists pgcrypto with schema extensions;",
      "",
    ),
  );
  type P = { id: string; name: string };
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/002_service_access.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/003_product_metadata.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/004_draw_controls.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec("alter role service_role bypassrls; set role service_role");
  assert.equal((await db.query("select * from participants")).rows.length, 11);
  await assert.rejects(
    db.query("update participants set is_admin=false where is_admin"),
  );
  await db.exec("reset role");
  const rows = (
    await db.query<P>("select id,name from participants order by name")
  ).rows;
  assert.equal(rows.length, 11);
  await db.exec("select seed_participants()");
  assert.equal((await db.query("select * from participants")).rows.length, 11);
  const admin = rows.find((p) => p.name === "Luiz")!.id,
    a = rows.find((p) => p.name === "Sabrina")!.id,
    b = rows.find((p) => p.name === "Junior")!.id;
  const au = "10000000-0000-4000-8000-000000000001",
    bu = "10000000-0000-4000-8000-000000000002",
    cu = "10000000-0000-4000-8000-000000000003";
  await db.query("insert into auth.users values ($1),($2),($3)", [au, bu, cu]);
  await db.query(
    "insert into gift_items(participant_id,description,image_url,price,currency) values($1,'Produto com metadados','https://m.media-amazon.com/exemplo.jpg',59.90,'BRL')",
    [admin],
  );
  const metadata = (
    await db.query<{ price: string; image_url: string }>(
      "select price,image_url from gift_items where participant_id=$1",
      [admin],
    )
  ).rows[0];
  assert.equal(Number(metadata.price), 59.9);
  assert.ok(metadata.image_url);
  await assert.rejects(
    db.query(
      "insert into gift_items(participant_id,description,price) values($1,'Preço inválido',-1)",
      [admin],
    ),
  );
  await db.query("delete from gift_items where participant_id=$1", [admin]);
  await db.query("update participants set auth_user_id=$1 where id=$2", [
    au,
    admin,
  ]);
  assert.equal(
    (
      await db.query<{ claim_participant: boolean }>(
        "select claim_participant($1,$2)",
        [a, bu],
      )
    ).rows[0].claim_participant,
    true,
  );
  assert.equal(
    (
      await db.query<{ claim_participant: boolean }>(
        "select claim_participant($1,$2)",
        [a, cu],
      )
    ).rows[0].claim_participant,
    false,
  );
  await db.query("select claim_participant($1,$2)", [b, cu]);
  async function session(uid: string) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      uid,
    ]);
    await db.exec("set role authenticated");
  }
  await session(bu);
  await assert.rejects(db.query("select admin_summary()"));
  await assert.rejects(db.query("select perform_draw('',true)"));
  await assert.rejects(db.query("select cancel_draw(true)"));
  await assert.rejects(
    db.query("update participants set is_admin=true where id=$1", [a]),
  );
  await assert.rejects(db.query("select * from draw_assignments"));
  await assert.rejects(db.query("select claim_participant($1,$2)", [b, bu]));
  await assert.rejects(
    db.query(
      "insert into gift_items(participant_id,description) values($1,'Indevido')",
      [b],
    ),
  );
  const preparedGift = await prepareGiftSave(
    giftDraftSchema.parse({
      description: "Livro",
      url: "https://www.amazon.com.br/dp/exemplo",
    }),
    null,
    true,
    async () => ({
      description: "Livro da loja",
      image_url: "https://m.media-amazon.com/exemplo.jpg",
      price: 59.9,
      currency: "BRL",
      url: "https://www.amazon.com.br/dp/exemplo",
      checked_at: "2026-01-01T00:00:00.000Z",
    }),
  );
  const giftFields = preparedGift.fields;
  await db.query(
    "insert into gift_items(participant_id,description,url,image_url,price,currency,price_checked_at) values($1,$2,$3,$4,$5,$6,$7)",
    [
      a,
      giftFields.description,
      giftFields.url,
      giftFields.image_url,
      giftFields.price,
      giftFields.currency,
      giftFields.price_checked_at,
    ],
  );
  await db.query(
    "insert into gift_items(participant_id,description) values($1,'Camiseta')",
    [a],
  );
  const persisted = (
    await db.query<{ image_url: string; price: string }>(
      "select image_url,price from gift_items where participant_id=$1 and description='Livro'",
      [a],
    )
  ).rows[0];
  assert.equal(persisted.image_url, giftFields.image_url);
  assert.equal(Number(persisted.price), 59.9);
  assert.equal((await db.query("select * from gift_items")).rows.length, 2);
  await session(cu);
  await db.query(
    "update gift_items set description='Indevido' where participant_id=$1",
    [a],
  );
  assert.equal(
    (
      await db.query<{ description: string }>(
        "select description from gift_items order by description",
      )
    ).rows[0].description,
    "Camiseta",
  );
  await session(au);
  const giftsBefore = (await db.query("select * from gift_items order by id"))
    .rows;
  await db.exec("reset role");
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/003_product_metadata.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.deepEqual(
    (await db.query("select * from gift_items order by id")).rows,
    giftsBefore,
  );
  await db.exec("alter table gift_items drop constraint gift_price_valid");
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/003_product_metadata.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assert.deepEqual(
    (await db.query("select * from gift_items order by id")).rows,
    giftsBefore,
  );
  await session(au);
  await assert.rejects(db.query("select perform_draw('',false)"));
  await db.query("select perform_draw('',true)");
  await db.exec("reset role");
  for (let run = 0; run < 50; run++) {
    const assignments = (
      await db.query<{
        giver_participant_id: string;
        recipient_participant_id: string;
      }>(
        "select * from draw_assignments a join draws d on d.id=a.draw_id where d.status='active'",
      )
    ).rows;
    assert.equal(assignments.length, 11);
    assert.equal(
      new Set(assignments.map((x) => x.recipient_participant_id)).size,
      11,
    );
    assert.equal(
      new Set(assignments.map((x) => x.giver_participant_id)).size,
      11,
    );
    assert.ok(
      assignments.every(
        (x) => x.giver_participant_id !== x.recipient_participant_id,
      ),
    );
    await session(au);
    await db.query("select perform_draw('',true)");
    await db.exec("reset role");
  }
  assert.deepEqual(
    (await db.query("select * from gift_items order by id")).rows,
    giftsBefore,
    "Refazer sorteios preserva todos os campos dos presentes",
  );
  await session(bu);
  assert.equal(
    (await db.query("select * from my_result(false)")).rows.length,
    0,
  );
  const own = (
    await db.query<{ participant_id: string }>("select * from my_result(true)")
  ).rows;
  assert.equal(own.length, 1);
  assert.notEqual(own[0].participant_id, a);
  await assert.rejects(db.query("select * from my_result($1,$2)", [true, b]));
  await session(au);
  await assert.rejects(db.query("select perform_draw('',false)"));
  const summary = (
    await db.query<{ admin_summary: { participants: unknown[] } }>(
      "select admin_summary()",
    )
  ).rows[0].admin_summary;
  assert.equal(summary.participants.length, 11);
  assert.equal(JSON.stringify(summary).includes("recipient"), false);
  await db.query("select perform_draw('',true)");
  await session(bu);
  assert.equal(
    (await db.query("select * from my_result(false)")).rows.length,
    0,
  );
  await session(au);
  await assert.rejects(
    db.query("select save_participant($1,'Luiz',false)", [admin]),
  );
  await db.query("select save_participant($1,'Sabrina editada',true)", [a]);
  assert.equal(
    (
      await db.query<{ status: string }>(
        "select status from draws order by version desc limit 1",
      )
    ).rows[0].status,
    "active",
  );
  await db.query("select save_participant(null,'Nova pessoa',true)");
  await db.query("select perform_draw('',true)");
  await session(bu);
  assert.equal(
    (await db.query("select * from my_result(true)")).rows.length,
    1,
  );
  await assert.rejects(db.query("select cancel_draw(true)"));
  await session(au);
  await assert.rejects(db.query("select cancel_draw(false)"));
  assert.equal(
    (await db.query("select id from draws where status='active'")).rows.length,
    1,
  );
  await db.query("select cancel_draw(true)");
  assert.deepEqual(
    (await db.query("select * from gift_items order by id")).rows,
    giftsBefore,
    "Cancelar preserva todos os campos dos presentes",
  );
  assert.equal(
    (await db.query("select id from draws where status='active'")).rows.length,
    0,
  );
  assert.ok(
    (
      await db.query<{ cancelled_at: string | null }>(
        "select cancelled_at from draws order by version desc limit 1",
      )
    ).rows[0].cancelled_at,
  );
  await assert.rejects(db.query("select cancel_draw(true)"));
  await session(bu);
  assert.equal(
    (await db.query("select * from my_result(true)")).rows.length,
    0,
  );
  await db.exec("reset role;set role anon");
  await assert.rejects(db.query("select cancel_draw(true)"));
  await assert.rejects(db.query("select * from gift_items"));
  assert.equal(
    (await db.query("select * from login_participants()")).rows.length,
    12,
  );
  await db.close();
});
