import { createClient } from "@supabase/supabase-js";
const required = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "ADMIN_INITIAL_PASSWORD",
];
if (required.some((k) => !process.env[k]))
  throw new Error("Configure as variáveis indicadas no README.");
const client = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);
async function main() {
  const seeded = await client.rpc("seed_participants");
  if (seeded.error) throw new Error("Aplique primeiro a migration.");
  const { data: p, error } = await client
    .from("participants")
    .select("id,auth_user_id")
    .eq("is_admin", true)
    .single();
  if (error || !p) throw new Error("Administrador não encontrado.");
  if (p.auth_user_id) {
    console.log("Administrador já provisionado.");
    return;
  }
  const email = `${p.id}@participantes.amigo-secreto.invalid`;
  const { data, error: authError } = await client.auth.admin.createUser({
    email,
    password: process.env.ADMIN_INITIAL_PASSWORD!,
    email_confirm: true,
  });
  let uid = data.user?.id;
  if (authError) {
    // Recover a user created by an interrupted previous run, without changing its password.
    for (let page = 1; !uid; page++) {
      const result = await client.auth.admin.listUsers({ page, perPage: 1000 });
      if (result.error) throw new Error("Falha ao consultar autenticação.");
      uid = result.data.users.find((u) => u.email === email)?.id;
      if (result.data.users.length < 1000) break;
    }
  }
  if (!uid) throw new Error("Não foi possível provisionar o administrador.");
  const linked = await client
    .from("participants")
    .update({ auth_user_id: uid })
    .eq("id", p.id)
    .is("auth_user_id", null);
  if (linked.error)
    throw new Error("Não foi possível vincular o administrador.");
  console.log("Luiz provisionado com segurança.");
}
main().catch(() => {
  console.error(
    "Provisionamento interrompido. Verifique migrations e variáveis seguras.",
  );
  process.exitCode = 1;
});
