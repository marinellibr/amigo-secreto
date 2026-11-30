-- Dados opcionais de um produto. Não altera presentes existentes nem as políticas RLS.
alter table public.gift_items
  add column if not exists image_url text,
  add column if not exists price numeric(12,2),
  add column if not exists currency text,
  add column if not exists price_checked_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.gift_items'::regclass and conname='gift_image_https') then
    alter table public.gift_items add constraint gift_image_https
      check (image_url is null or (length(image_url)<=2048 and image_url ~ '^https://[^[:space:]]+$'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.gift_items'::regclass and conname='gift_price_valid') then
    alter table public.gift_items add constraint gift_price_valid
      check (price is null or (price >= 0 and price < 100000000));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.gift_items'::regclass and conname='gift_currency_valid') then
    alter table public.gift_items add constraint gift_currency_valid
      check (currency is null or currency in ('BRL','USD','EUR'));
  end if;
end $$;
