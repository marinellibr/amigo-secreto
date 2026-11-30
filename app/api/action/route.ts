import { NextRequest, NextResponse } from "next/server";
import { db, service } from "@/lib/supabase";
import { giftSchema, nameSchema, uuid } from "@/lib/validation";
import { sameOrigin } from "@/lib/origin";
import { extractProduct } from "@/lib/product-fetch";
import { canExtract } from "@/lib/product-limit";
import { ProductExtractionError } from "@/lib/product";
import { ProductPreviewCache } from "@/lib/product-cache";
const previews = new ProductPreviewCache();
export async function POST(req: NextRequest) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Origem inválida." }, { status: 403 });
  try {
    const client = await db();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user)
      return NextResponse.json(
        { error: "Sessão expirada. Entre novamente." },
        { status: 401 },
      );
    const { data: me } = await client
      .from("participants")
      .select("*")
      .eq("auth_user_id", user.id)
      .eq("is_active", true)
      .single();
    if (!me)
      return NextResponse.json(
        { error: "Sessão expirada ou participante inativo." },
        { status: 401 },
      );
    const b = await req.json();
    if (b.action === "gift-preview") {
      const id = uuid.safeParse(b.id);
      if (!id.success)
        return NextResponse.json(
          { error: "Presente inválido." },
          { status: 400 },
        );
      const { data: gift, error } = await client
        .from("gift_items")
        .select("url")
        .eq("id", id.data)
        .single();
      if (error || !gift?.url)
        return NextResponse.json(
          { error: "Este presente não possui um link disponível." },
          { status: 404 },
        );
      if (!canExtract(`preview:${user.id}`, Date.now(), 60))
        return NextResponse.json(
          { error: "Aguarde um minuto para buscar outras fotos." },
          { status: 429 },
        );
      try {
        return NextResponse.json({
          product: await previews.load(
            gift.url,
            () => extractProduct(gift.url),
            b.refresh === true,
          ),
        });
      } catch (error) {
        return NextResponse.json(
          {
            error:
              error instanceof ProductExtractionError
                ? error.message
                : "A loja não respondeu à busca da foto. Você pode tentar novamente ou abrir o link.",
          },
          { status: 422 },
        );
      }
    }
    if (b.action === "gift-extract") {
      if (typeof b.url !== "string" || b.url.length > 2048)
        return NextResponse.json(
          { error: "Informe um link de produto válido." },
          { status: 400 },
        );
      if (!canExtract(user.id))
        return NextResponse.json(
          { error: "Aguarde um minuto antes de consultar outros produtos." },
          { status: 429 },
        );
      try {
        return NextResponse.json({ product: await extractProduct(b.url) });
      } catch (error) {
        const message =
          error instanceof ProductExtractionError
            ? error.message
            : "Não foi possível consultar a loja agora. Preencha o nome manualmente ou tente novamente.";
        return NextResponse.json({ error: message }, { status: 422 });
      }
    }
    let result;
    if (b.action === "reveal") {
      result = await client.rpc("my_result", { p_reveal: true });
      if (result.error) throw new Error();
      if (!result.data?.length)
        return NextResponse.json(
          { error: "Sorteio ainda não realizado ou invalidado." },
          { status: 409 },
        );
      return NextResponse.json({ result: result.data[0] });
    }
    if (b.action === "gift-save") {
      const parsed = giftSchema.safeParse({
        description: b.description,
        url: b.url,
        image_url: b.image_url,
        price: b.price,
        currency: b.currency,
      });
      if (!parsed.success)
        return NextResponse.json(
          {
            error:
              "Preencha a descrição e use um link válido com http ou https.",
          },
          { status: 400 },
        );
      const fields = {
        ...parsed.data,
        url: parsed.data.url || null,
        participant_id: me.id,
        ...(parsed.data.price !== undefined
          ? {
              price_checked_at:
                parsed.data.price !== null ? new Date().toISOString() : null,
            }
          : {}),
      };
      result = b.id
        ? await client
            .from("gift_items")
            .update(fields)
            .eq("id", uuid.parse(b.id))
            .eq("participant_id", me.id)
        : await client.from("gift_items").insert(fields);
    } else if (b.action === "gift-delete") {
      result = await client
        .from("gift_items")
        .delete()
        .eq("id", uuid.parse(b.id))
        .eq("participant_id", me.id);
    } else {
      if (!me.is_admin)
        return NextResponse.json(
          { error: "Acesso administrativo negado." },
          { status: 403 },
        );
      if (b.action === "participant-save") {
        result = await client.rpc("save_participant", {
          p_id: b.id ? uuid.parse(b.id) : null,
          p_name: nameSchema.parse(b.name),
          p_active: b.active !== false,
        });
      } else if (b.action === "draw") {
        result = await client.rpc("perform_draw", {
          p_confirmation: "",
          p_second: b.confirmed === true,
        });
      } else if (b.action === "draw-cancel") {
        result = await client.rpc("cancel_draw", {
          p_confirmed: b.confirmed === true,
        });
      } else if (b.action === "reset") {
        const admin = service();
        const { data: p } = await admin
          .from("participants")
          .select("auth_user_id,is_admin")
          .eq("id", uuid.parse(b.id))
          .single();
        if (!p || p.is_admin)
          return NextResponse.json(
            { error: "O cadastro administrativo está protegido." },
            { status: 403 },
          );
        if (p.auth_user_id) {
          result = await admin.auth.admin.deleteUser(p.auth_user_id);
        }
      } else
        return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }
    if (result?.error)
      return NextResponse.json(
        {
          error:
            b.action === "draw"
              ? "Confirme a operação e tenha pelo menos 2 participantes ativos."
              : b.action === "draw-cancel"
                ? "Não foi possível cancelar. Confira se existe um sorteio ativo e se o banco foi atualizado."
                : "Não foi possível salvar. Confira os campos e nomes duplicados.",
        },
        { status: 400 },
      );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      {
        error: "Não foi possível concluir. Confira os dados e tente novamente.",
      },
      { status: 400 },
    );
  }
}
