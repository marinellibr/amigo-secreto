import { NextRequest, NextResponse } from "next/server";
import { configured, db, identity, service } from "@/lib/supabase";
import { z } from "zod";
import { sameOrigin } from '@/lib/origin';
export async function POST(req: NextRequest) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Origem inválida." }, { status: 403 });
  if (!configured())
    return NextResponse.json(
      { error: "Configure o Supabase para continuar." },
      { status: 503 },
    );
  const client = await db();
  try {
    const body = await req.json();
    if (body.mode === "logout") {
      await client.auth.signOut();
      return NextResponse.json({ ok: true });
    }
    const parsed = z
      .object({
        id: z.uuid(),
        password: z.string().min(6).max(128),
        mode: z.enum(["login", "register"]),
        confirmation: z.string().nullish(),
      })
      .safeParse(body);
    if (!parsed.success)
      return NextResponse.json(
        {
          error:
            "Escolha seu nome e use uma senha com pelo menos 6 caracteres.",
        },
        { status: 400 },
      );
    const { id, password, mode, confirmation } = parsed.data;
    const admin = service();
    const { data: p, error: participantError, status: participantStatus } = await admin
      .from("participants")
      .select("id,is_admin,is_active,auth_user_id")
      .eq("id", id)
      .single();
    if (participantError) {
      console.error('AUTH_PARTICIPANT_LOOKUP', { status: participantStatus, code: participantError.code });
    }
    if (!p?.is_active) throw new Error();
    if (mode === "register") {
      if (password !== confirmation)
        return NextResponse.json(
          { error: "As senhas não coincidem." },
          { status: 400 },
        );
      if (p.auth_user_id || p.is_admin)
        return NextResponse.json(
          { error: "Nome já cadastrado. Entre com sua senha." },
          { status: 409 },
        );
      const created = await admin.auth.admin.createUser({
        email: identity(id),
        password,
        email_confirm: true,
      });
      if (created.error || !created.data.user)
        return NextResponse.json(
          {
            error: "Nome já cadastrado ou cadastro indisponível. Tente entrar.",
          },
          { status: 409 },
        );
      const claim = await admin.rpc("claim_participant", {
        p_id: id,
        p_user: created.data.user.id,
      });
      if (claim.error || !claim.data) {
        await admin.auth.admin.deleteUser(created.data.user.id);
        return NextResponse.json(
          { error: "Não foi possível reivindicar este nome." },
          { status: 409 },
        );
      }
    }
    const login = await client.auth.signInWithPassword({
      email: identity(id),
      password,
    });
    if (login.error)
      return NextResponse.json(
        { error: "Senha incorreta ou acesso temporariamente indisponível." },
        { status: 401 },
      );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('AUTH_FAILURE', error instanceof Error ? error.name : 'UnknownError');
    return NextResponse.json(
      { error: "Não foi possível entrar. Tente novamente." },
      { status: 400 },
    );
  }
}
