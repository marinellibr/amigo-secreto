import { configured, db } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { Dashboard } from "../ui";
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
  if (!me) redirect("/");
  const [
    { data: participants },
    { data: gifts },
    { data: draws },
    { data: result },
  ] = await Promise.all([
    client.rpc("list_members"),
    client.from("gift_items").select("*").order("created_at"),
    client
      .from("draws")
      .select("*")
      .order("version", { ascending: false })
      .limit(1),
    client.rpc("my_result"),
  ]);
  return (
    <Dashboard
      me={me}
      participants={participants || []}
      gifts={gifts || []}
      draw={draws?.[0] || null}
      initialResult={result?.[0]?.name || null}
    />
  );
}
