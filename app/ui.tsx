"use client";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { participantInitials } from "@/lib/initials";
import { GiftForm, GiftImage, GiftPrice, type GiftData } from "./gift-form";
import {
  Gift,
  LogOut,
  LayoutDashboard,
  Users,
  ShieldCheck,
  ArrowRight,
  Plus,
  ExternalLink,
  Pencil,
  Trash2,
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
type GiftItem = GiftData;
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
      <span>Amigo Secreto</span>
    </span>
  );
}
function ChristmasArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`christmas-art ${className}`}
      viewBox="0 0 240 160"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="123" cy="148" rx="100" ry="8" fill="#dce5d6" />
      <path d="M62 119h12v28H62z" fill="#856447" />
      <path
        d="M68 12 37 62h15l-27 40h18l-24 31h98l-25-31h18L84 62h15z"
        fill="#285b46"
      />
      <path d="m68 12 1 121h48l-25-31h18L84 62h15z" fill="#204d40" />
      <path d="m68 1 4 9 10 1-8 6 2 10-8-5-9 5 2-10-8-6 11-1z" fill="#c3a05a" />
      <g fill="#d7b772">
        <circle cx="58" cy="61" r="3" />
        <circle cx="83" cy="85" r="3" />
        <circle cx="48" cy="106" r="3" />
        <circle cx="75" cy="121" r="3" />
      </g>
      <g fill="#bb5148">
        <circle cx="72" cy="45" r="4" />
        <circle cx="55" cy="86" r="4" />
        <circle cx="92" cy="116" r="4" />
      </g>
      <rect x="126" y="93" width="82" height="53" rx="4" fill="#ad4d48" />
      <rect x="121" y="84" width="92" height="16" rx="3" fill="#bd5b51" />
      <path d="M160 84h15v62h-15z" fill="#f1dfb5" />
      <path
        d="M167 85c-33 0-31-31-14-26 9 3 14 15 14 26Zm0 0c33 0 31-31 14-26-9 3-14 15-14 26Z"
        fill="none"
        stroke="#e4c888"
        strokeWidth="5"
      />
      <rect x="93" y="119" width="49" height="32" rx="3" fill="#c7a15d" />
      <rect x="90" y="112" width="55" height="10" rx="2" fill="#d8b673" />
      <path d="M112 112h10v39h-10z" fill="#faf1dc" />
      <g fill="#c3a05a">
        <path d="m206 21 2 7 7 2-7 2-2 7-2-7-7-2 7-2z" />
        <circle cx="226" cy="66" r="2" />
        <circle cx="126" cy="28" r="2" />
      </g>
    </svg>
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
      </header>
      <main className="login-grid">
        <ChristmasArt className="login-art" />
        <section className="login-card">
          <h1>Entrar</h1>
          <p>Selecione seu nome para entrar ou criar sua senha.</p>
          {setup ? (
            <div className="notice">
              <strong>Configuração pendente</strong>
              <p>
                O Supabase ainda precisa ser conectado. Siga as instruções do
                README para ativar participantes, senhas e sorteios reais.
              </p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <label htmlFor="participant">Seu nome</label>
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
        </section>
      </main>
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
        <nav>
          <Link className={!admin ? "selected" : ""} href="/dashboard">
            <LayoutDashboard size={19} />
            Meu painel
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
        <ChristmasArt className="sidebar-art" />
      </aside>
      <div className="app-body">
        <header className="topbar">
          <span>{me.name}</span>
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
  return (
    <Shell me={me}>
      <div className="heading">
        <div>
          <h1>Meu painel</h1>
        </div>
      </div>
      <section className="reveal-card">
        <div className="reveal-content">
          <h2>Quem eu tirei?</h2>
          {active && !result && <p>O sorteio está disponível.</p>}
          {active ? (
            result ? (
              <div className="revealed" key={result}>
                <Gift />
                <span className="recipient-name">{result}</span>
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
                  ? "Carregando resultado…"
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
        <ChristmasArt className="reveal-art" />
      </section>
      <div className="section-heading">
        <div>
          <h2>Minha lista de presentes</h2>
        </div>
        <span className="count">
          {mine.length} {mine.length === 1 ? "sugestão" : "sugestões"}
        </span>
      </div>
      <div className="own-grid">
        <section className="card">
          <h3>
            <Plus size={19} />
            {editing ? "Editar presente" : "Adicionar presente"}
          </h3>
          <GiftForm
            key={editing?.id || "new"}
            editing={editing}
            pending={pending}
            onCancel={() => setEditing(null)}
            onSave={(body, done) =>
              action(
                { action: "gift-save", ...body },
                editing
                  ? "Presente atualizado."
                  : "Presente adicionado à sua lista.",
                () => {
                  setEditing(null);
                  done();
                },
              )
            }
          />
        </section>
        <section className="card gift-list">
          <h3>
            <Gift size={19} />
            Suas sugestões
          </h3>
          {!mine.length && (
            <div className="empty">
              <Gift size={32} />
              <p>Nenhum presente cadastrado.</p>
            </div>
          )}
          {mine.map((g) => (
            <article className="gift-row" key={g.id}>
              <GiftImage url={g.image_url} />
              <div>
                <strong>{g.description}</strong>
                <GiftPrice gift={g} />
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
                <span className="avatar" aria-hidden="true">
                  {participantInitials(p.name)}
                </span>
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
                      <GiftImage url={g.image_url} />
                      <p>{g.description}</p>
                      <GiftPrice gift={g} />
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
          <h1>Administração</h1>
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
          <Gift size={23} /> Sorteio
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
              <span className="avatar" aria-hidden="true">
                {participantInitials(p.name)}
              </span>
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
              {draw ? "Refazer o sorteio?" : "Realizar sorteio?"}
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
                  "Sorteio realizado.",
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
