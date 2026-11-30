-- Dados opcionais de um produto. Não altera presentes existentes nem as políticas RLS.
alter table public.gift_items
  add column if not exists image_url text,
  add column if not exists price numeric(12,2),
  add column if not exists currency text,
  add column if not exists price_checked_at timestamptz;
alter table public.gift_items add constraint gift_image_https
  check (image_url is null or (length(image_url)<=2048 and image_url ~ '^https://[^[:space:]]+$'));
alter table public.gift_items add constraint gift_price_valid
  check (price is null or (price >= 0 and price < 100000000));
alter table public.gift_items add constraint gift_currency_valid
  check (currency is null or currency in ('BRL','USD','EUR'));
