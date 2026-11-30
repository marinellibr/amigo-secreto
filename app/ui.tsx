"use client";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { participantInitials } from '@/lib/initials';
import {
  Gift,
  TreePine,
  Star,
  LogOut,
  LayoutDashboard,
  Users,
  ShieldCheck,
  ArrowRight,
  Plus,
  ExternalLink,
  Pencil,
  Trash2,
  Sparkles,
  Check,
  Heart,
} from "lucide-react";
type Participant = {
  id: string;
  name: string;
  is_active?: boolean;
  is_admin?: boolean;
  registered?: boolean;
  revealed?: boolean;
  gifts?: number;
};
type GiftItem = {
  id: string;
  participant_id: string;
  description: string;
  url: string | null;
};
type Draw = { status: string; version: number; created_at: string };
async function request(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Não foi possível concluir.");
  return data;
}
function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <Gift size={25} />
      </span>
      <span>
        entre laços<small>AMIGO SECRETO DA FAMÍLIA</small>
      </span>
    </span>
  );
}
function Footer() {
  return (
    <footer>
      Feito de carinho, guardado em segredo. <Heart size={13} /> Feliz Natal!
    </footer>
  );
}
export function Login({
  participants,
  setup = false,
}: {
  participants: Participant[];
  setup?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const p = participants.find((p) => p.id === selected);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError("");
    start(async () => {
      try {
        await request("/api/auth", {
          id: selected,
          password: data.get("password"),
          confirmation: data.get("confirmation"),
          mode: p?.registered ? "login" : "register",
        });
        router.push("/dashboard");
        router.refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }
  return (
    <div className="login-page">
      <header className="login-header">
        <Brand />
        <span className="eyebrow">
          <Star size={14} /> UMA TRADIÇÃO CHEIA DE AFETO
        </span>
      </header>
      <main className="login-grid">
        <section className="welcome">
          <div className="tag">
            <TreePine size={16} /> NOSSO AMIGO SECRETO
          </div>
          <h1>
            O melhor presente
            <br />é estar <em>juntos.</em>
          </h1>
          <p>
            Um pouquinho de mistério, uma boa dose de carinho e uma surpresa
            feita para quem a gente ama.
          </p>
          <div className="gift-art" aria-hidden="true">
            <Star className="art-star" />
            <div className="pine">
              <TreePine size={155} strokeWidth={1} />
            </div>
            <div className="present big">
              <Gift size={105} strokeWidth={1} />
            </div>
            <div className="present small">
              <Gift size={65} strokeWidth={1} />
            </div>
            <span className="art-note">de alguém que te quer bem ♡</span>
          </div>
          <div className="welcome-note">
            <ShieldCheck size={19} />
            <span>
              Seu segredo fica seguro.
              <br />
              <small>Só você descobre quem tirou.</small>
            </span>
          </div>
        </section>
        <section className="login-card">
          <span className="circle-icon">
            <Gift size={26} />
          </span>
          <h2>Que bom ter você aqui!</h2>
          <p>Encontre seu nome e entre nessa surpresa.</p>
          {setup ? (
            <div className="notice">
              <strong>Estamos preparando a nossa festa</strong>
              <p>
                O Supabase ainda precisa ser conectado. Siga as instruções do
                README para ativar participantes, senhas e sorteios reais.
              </p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="participant">Quem é você?</label>
              <select
                id="participant"
                value={selected}
                required
                onChange={(e) => {
                  setSelected(e.target.value);
                  setError("");
                }}
              >
                <option value="">Selecione seu nome</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {p && (
                <>
                  <label htmlFor="password">
                    {p.registered ? "Sua senha" : "Crie sua senha"}
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={
                      p.registered ? "current-password" : "new-password"
                    }
                    minLength={6}
                    maxLength={128}
                    placeholder="Pelo menos 6 caracteres"
                    required
                  />
                  {!p.registered && (
                    <>
                      <label htmlFor="confirmation">Confirme sua senha</label>
                      <input
                        id="confirmation"
                        name="confirmation"
                        type="password"
                        autoComplete="new-password"
                        minLength={6}
                        required
                      />
                    </>
                  )}
                </>
              )}
              <button className="primary wide" disabled={!p || pending}>
                {pending
                  ? "Um instante…"
                  : p?.registered
                    ? "Entrar com minha senha"
                    : "Criar minha senha"}
                <ArrowRight size={17} />
              </button>
              <p className="error" role="alert">
                {error}
              </p>
            </form>
          )}
          <div className="card-bottom">
            <Star size={14} /> Cada nome, uma história. Cada presente, um
            carinho.
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
function Shell({
  me,
  admin = false,
  children,
}: {
  me: Participant;
  admin?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="app-shell">
      <aside>
        <Brand />
        <div className="aside-caption">UM NATAL PARA LEMBRAR</div>
        <nav>
          <Link className={!admin ? "selected" : ""} href="/dashboard">
            <LayoutDashboard size={19} />
            Meu cantinho
          </Link>
          <Link href="/dashboard#listas">
            <Gift size={19} />
            Listas de presentes
          </Link>
          {me.is_admin && (
            <Link className={admin ? "selected" : ""} href="/admin">
              <ShieldCheck size={19} />
              Administração
            </Link>
          )}
        </nav>
        <div className="aside-bottom">
          <TreePine size={36} />
          <p>
            O carinho é de todos.
            <br />O segredo é só seu.
          </p>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <span>
            <Star size={15} /> A magia está nos detalhes
          </span>
          <button
            className="quiet"
            onClick={async () => {
              await request("/api/auth", { mode: "logout" });
              router.push("/");
              router.refresh();
            }}
          >
            <LogOut size={16} />
            Sair
          </button>
        </header>
        <main className="content">{children}</main>
        <Footer />
      </div>
      <nav className="mobile-nav">
        <Link href="/dashboard">
          <LayoutDashboard size={19} />
          Início
        </Link>
        <Link href="/dashboard#listas">
          <Gift size={19} />
          Presentes
        </Link>
        {me.is_admin && (
          <Link href="/admin">
            <ShieldCheck size={19} />
            Administração
          </Link>
        )}
      </nav>
    </div>
  );
}
function GiftLink({ url }: { url: string | null }) {
  return url ? (
    <a
      className="gift-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      Ver presente <ExternalLink size={13} />
    </a>
  ) : null;
}
export function Dashboard({
  me,
  participants,
  gifts,
  draw,
  initialResult,
}: {
  me: Participant;
  participants: Participant[];
  gifts: GiftItem[];
  draw: Draw | null;
  initialResult: string | null;
}) {
  const router = useRouter();
  const [result, setResult] = useState(initialResult);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<GiftItem | null>(null);
  const mine = gifts.filter((g) => g.participant_id === me.id);
  const active = draw?.status === "active";
  useEffect(() => {
    setResult(initialResult);
  }, [initialResult, draw?.version, draw?.status]);
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 15000);
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);
  function action(body: unknown, success: string, done?: () => void) {
    setMessage("");
    start(async () => {
      try {
        await request("/api/action", body);
        done?.();
        setMessage(success);
        router.refresh();
      } catch (e) {
        setMessage((e as Error).message);
      }
    });
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    action(
      {
        action: "gift-save",
        id: editing?.id,
        description: f.get("description"),
        url: f.get("url"),
      },
      editing ? "Presente atualizado." : "Presente adicionado à sua lista.",
      () => {
        setEditing(null);
        form.reset();
      },
    );
  }
  return (
    <Shell me={me}>
      <div className="heading">
        <div>
          <div className="eyebrow">NOSSO ENCONTRO, NOSSAS SURPRESAS</div>
          <h1>
            Olá, {me.name} <span className="wave">✦</span>
          </h1>
          <p>Seu cantinho para espalhar carinho neste Natal.</p>
        </div>
        <span className="tag">
          <TreePine size={16} /> Natal em família
        </span>
      </div>
      <section className="reveal-card">
        <div className="reveal-content">
          <span className="eyebrow">UM SEGREDO GUARDADO COM CARINHO</span>
          <h2>Quem eu tirei?</h2>
          <p>
            {active
              ? "A surpresa já está esperando por você."
              : "Assim que o sorteio estiver pronto, sua surpresa aparece aqui."}
          </p>
          {active ? (
            result ? (
              <div className="revealed" key={result}>
                <Sparkles />
                <span className="recipient-name">{result}</span>
                <small>Prepare um presente cheio de carinho!</small>
              </div>
            ) : (
              <button
                className="cream"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    try {
                      const d = await request("/api/action", {
                        action: "reveal",
                      });
                      setResult(d.result.name);
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  })
                }
              >
                <Gift size={18} />
                {pending
                  ? "Abrindo sua surpresa…"
                  : "Revelar meu amigo secreto"}
              </button>
            )
          ) : (
            <span className="status">
              {draw
                ? "Sorteio invalidado · aguardando um novo sorteio"
                : "Sorteio ainda não realizado"}
            </span>
          )}
        </div>
        <div className="secret-gift" aria-hidden="true">
          <Star size={24} />
          <Gift size={118} strokeWidth={1} />
          <span>para você</span>
        </div>
      </section>
      <div className="section-heading">
        <div>
          <h2>Minha lista de presentes</h2>
          <p>Dê uma ajudinha para quem quer te surpreender.</p>
        </div>
        <span className="count">
          {mine.length} {mine.length === 1 ? "sugestão" : "sugestões"}
        </span>
      </div>
      <div className="own-grid">
        <section className="card">
          <h3>
            <Plus size={19} />
            {editing ? "Editar sugestão" : "O que você gostaria de ganhar?"}
          </h3>
          <form key={editing?.id || "new"} onSubmit={save}>
            <label htmlFor="description">Nome ou descrição do presente</label>
            <input
              id="description"
              name="description"
              maxLength={200}
              required
              defaultValue={editing?.description || ""}
              placeholder="Ex.: um livro de ficção, camiseta tamanho M…"
            />
            <label htmlFor="url">
              Link do presente <span>(opcional)</span>
            </label>
            <input
              id="url"
              name="url"
              type="url"
              maxLength={2048}
              defaultValue={editing?.url || ""}
              placeholder="https://"
            />
            <button disabled={pending} className="primary wide">
              <Plus size={17} />
              {editing ? "Salvar alteração" : "Adicionar à minha lista"}
            </button>
            {editing && (
              <button
                type="button"
                className="quiet wide"
                onClick={() => setEditing(null)}
              >
                Cancelar edição
              </button>
            )}
          </form>
        </section>
        <section className="card gift-list">
          <h3>
            <Gift size={19} />
            Suas sugestões
          </h3>
          {!mine.length && (
            <div className="empty">
              <Gift size={32} />
              <p>Sua lista ainda está esperando o primeiro desejo.</p>
              <small>Adicione uma sugestão ao lado.</small>
            </div>
          )}
          {mine.map((g) => (
            <article className="gift-row" key={g.id}>
              <span className="gift-mini">
                <Gift size={19} />
              </span>
              <div>
                <strong>{g.description}</strong>
                <GiftLink url={g.url} />
                <div className="row-actions">
                  <button disabled={pending} onClick={() => setEditing(g)}>
                    <Pencil size={13} />
                    Editar
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => {
                      if (confirm("Excluir esta sugestão?"))
                        action(
                          { action: "gift-delete", id: g.id },
                          "Presente excluído.",
                        );
                    }}
                  >
                    <Trash2 size={13} />
                    Excluir
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>
      <p className="feedback" role="status">
        {message}
      </p>
      <section id="listas">
        <div className="section-heading">
          <div>
            <h2>Listas de presentes</h2>
            <p>Pequenas pistas para acertar no carinho.</p>
          </div>
          <span className="count">
            <Users size={14} />
            {participants.length} pessoas
          </span>
        </div>
        <div className="people-grid">
          {participants.map((p) => (
            <details className="card person" key={p.id}>
              <summary>
                <span className="avatar" aria-hidden="true">{participantInitials(p.name)}</span>
                <span>
                  {p.name}
                  <small>
                    {gifts.filter((g) => g.participant_id === p.id).length}{" "}
                    sugestões
                  </small>
                </span>
                <Plus size={17} />
              </summary>
              <div className="person-gifts">
                {gifts
                  .filter((g) => g.participant_id === p.id)
                  .map((g) => (
                    <div key={g.id}>
                      <p>{g.description}</p>
                      <GiftLink url={g.url} />
                    </div>
                  ))}
                {!gifts.some((g) => g.participant_id === p.id) && (
                  <p>Esta pessoa ainda não adicionou sugestões.</p>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>
    </Shell>
  );
}
export function Admin({
  me,
  participants,
  draw,
}: {
  me: Participant;
  participants: Participant[];
  draw: Draw | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<Participant | null>(null);
  const [redraw, setRedraw] = useState(false);
  const active = participants.filter((p) => p.is_active);
  const revealed = participants.filter((p) => p.revealed).length;
  useEffect(() => {
    if (!redraw) return;
    const previous = document.activeElement as HTMLElement | null;
    const modal = document.querySelector<HTMLElement>('[role="dialog"]');
    const controls = () =>
      Array.from(
        modal?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,a[href]",
        ) || [],
      );
    controls()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRedraw(false);
      if (e.key === "Tab") {
        const nodes = controls();
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, [redraw]);
  function act(body: unknown, success: string) {
    start(async () => {
      try {
        await request("/api/action", body);
        setMessage(success);
        setEdit(null);
        setRedraw(false);
        router.refresh();
      } catch (e) {
        setMessage((e as Error).message);
      }
    });
  }
  return (
    <Shell me={me} admin>
      <div className="heading">
        <div>
          <div className="eyebrow">TUDO PRONTO PARA A NOSSA FESTA</div>
          <h1>Administração</h1>
          <p>Cuide dos detalhes. A surpresa continua em segredo.</p>
        </div>
        <span className="tag">
          <ShieldCheck size={16} /> Acesso de Luiz
        </span>
      </div>
      <div className="stats">
        {[
          ["Participantes ativos", active.length],
          ["Já criaram senha", active.filter((p) => p.registered).length],
          ["Ainda sem senha", active.filter((p) => !p.registered).length],
          ["Já revelaram", revealed],
          ["Com presentes", active.filter((p) => (p.gifts || 0) > 0).length],
          [
            "Sorteio",
            draw?.status === "active"
              ? "Disponível"
              : draw
                ? "Invalidado"
                : "Pendente",
          ],
        ].map(([k, v]) => (
          <div className="card" key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <section className="card draw-admin">
        <h2>
          <Sparkles size={23} /> A hora da surpresa
        </h2>
        <p>
          {draw
            ? `Último sorteio: ${new Date(draw.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · versão ${draw.version}`
            : "Nenhum sorteio realizado."}
        </p>
        <p>
          {draw?.status === "active"
            ? `${active.length} participantes incluídos · ${revealed} revelações`
            : "É necessário realizar um novo sorteio para liberar os resultados."}
        </p>
        <button
          className="primary"
          disabled={pending || active.length < 2}
          onClick={() => setRedraw(true)}
        >
          <Gift size={18} />
          {draw ? "Sortear novamente" : "Realizar sorteio"}
        </button>
        {active.length < 2 && (
          <p className="error">
            Participantes insuficientes. Cadastre pelo menos duas pessoas.
          </p>
        )}
      </section>
      <div className="section-heading">
        <div>
          <h2>Participantes</h2>
          <p>Alterações na participação invalidam o sorteio atual.</p>
        </div>
      </div>
      <section className="card">
        <h3>{edit ? "Editar participante" : "Adicionar participante"}</h3>
        <form
          className="inline-form"
          key={edit?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            act(
              {
                action: "participant-save",
                id: edit?.id,
                name: f.get("name"),
                active: edit ? edit.is_active : true,
              },
              "Participante salvo. Se a composição mudou, faça um novo sorteio.",
            );
            e.currentTarget.reset();
          }}
        >
          <label className="sr-only" htmlFor="name">
            Nome
          </label>
          <input
            id="name"
            name="name"
            maxLength={80}
            required
            placeholder="Nome do participante"
            defaultValue={edit?.name || ""}
          />
          <button className="primary" disabled={pending}>
            {edit ? "Salvar nome" : "Adicionar"}
          </button>
          {edit && (
            <button
              type="button"
              className="quiet"
              onClick={() => setEdit(null)}
            >
              Cancelar
            </button>
          )}
        </form>
      </section>
      <p role="status" className="feedback">
        {message}
      </p>
      <div className="people-grid">
        {participants.map((p) => (
          <article className="card admin-person" key={p.id}>
            <h3>
              <span className="avatar" aria-hidden="true">{participantInitials(p.name)}</span>
              {p.name}
              {p.is_admin && <ShieldCheck size={16} />}
            </h3>
            <span className="count">{p.is_active ? "Ativo" : "Inativo"}</span>
            <p>
              {p.registered ? "✓ Senha criada" : "Aguardando cadastro"}
              <br />
              {p.revealed ? "✓ Resultado revelado" : "Resultado não revelado"}
              <br />
              {p.gifts || 0} presentes cadastrados
            </p>
            <div className="admin-actions">
              <button
                className="quiet"
                disabled={pending}
                onClick={() => setEdit(p)}
              >
                <Pencil size={14} />
                Editar
              </button>
              {!p.is_admin && (
                <>
                  <button
                    className="quiet"
                    disabled={pending}
                    onClick={() => {
                      if (
                        confirm(
                          `${p.is_active ? "Desativar" : "Reativar"} ${p.name}? O sorteio atual será invalidado.`,
                        )
                      )
                        act(
                          {
                            action: "participant-save",
                            id: p.id,
                            name: p.name,
                            active: !p.is_active,
                          },
                          "Participação atualizada. Realize um novo sorteio.",
                        );
                    }}
                  >
                    {p.is_active ? "Desativar" : "Reativar"}
                  </button>
                  <button
                    className="quiet danger"
                    disabled={pending || !p.registered}
                    onClick={() => {
                      if (
                        confirm(
                          `Redefinir o cadastro de ${p.name}? O acesso antigo será encerrado. A lista de presentes será preservada.`,
                        )
                      )
                        act(
                          { action: "reset", id: p.id },
                          "Cadastro redefinido. A pessoa já pode criar uma nova senha.",
                        );
                    }}
                  >
                    Redefinir cadastro
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>
      {redraw && (
        <div className="modal-backdrop">
          <section
            className="modal card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="draw-title"
          >
            <h2 id="draw-title">
              {draw ? "Refazer o sorteio?" : "Preparar as surpresas?"}
            </h2>
            <p>
              Todos os {active.length} participantes ativos receberão uma nova
              atribuição. Os resultados anteriores serão invalidados.
            </p>
            {revealed > 0 && (
              <div className="notice warning">
                <strong>{revealed} pessoas já visualizaram o resultado.</strong>
                <p>
                  Avise a família: todos os resultados atuais perderão a
                  validade.
                </p>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                if (
                  !confirm(
                    "Confirma a realização de um novo sorteio para todos?",
                  )
                )
                  return;
                act(
                  {
                    action: "draw",
                    confirmation: f.get("confirmation"),
                    second: true,
                  },
                  "Sorteio realizado! Cada segredo está guardado com segurança.",
                );
              }}
            >
              {revealed > 0 && (
                <>
                  <label htmlFor="confirmation">Digite REFAZER SORTEIO</label>
                  <input
                    id="confirmation"
                    name="confirmation"
                    autoFocus
                    required
                    pattern="REFAZER SORTEIO"
                    autoComplete="off"
                  />
                </>
              )}
              <button className="primary wide" disabled={pending}>
                {pending ? "Sorteando…" : "Confirmar sorteio"}
              </button>
              <button
                className="quiet wide"
                type="button"
                onClick={() => setRedraw(false)}
              >
                Cancelar
              </button>
            </form>
            <p role="alert">{message}</p>
          </section>
        </div>
      )}
    </Shell>
  );
}
