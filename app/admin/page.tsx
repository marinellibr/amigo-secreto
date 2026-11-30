import { configured, db } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { Admin } from "../ui";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!configured()) redirect("/");
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/");
  const { data: me } = await client
    .from("participants")
    .select("*")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .single();
  if (!me?.is_admin) redirect("/dashboard");
  const [{ data: summary }, { data: draws }] = await Promise.all([
    client.rpc("admin_summary"),
    client
      .from("draws")
      .select("*")
      .order("version", { ascending: false })
      .limit(1),
  ]);
  if (!summary) throw new Error("Não foi possível carregar a administração.");
  return (
    <Admin
      me={me}
      participants={summary.participants}
      draw={draws?.[0] || null}
    />
  );
}
