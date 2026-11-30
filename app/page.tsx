import { configured, db } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { Login } from "./ui";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!configured()) return <Login participants={[]} setup />;
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (user) {
    const { data: me } = await client
      .from("participants")
      .select("id")
      .eq("auth_user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    if (me) redirect("/dashboard");
  }
  const { data, error } = await client.rpc("login_participants");
  return <Login participants={data || []} setup={!!error} />;
}
