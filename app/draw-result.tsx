"use client";
import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Gift } from "lucide-react";
import { GiftImage, GiftLink, GiftPrice, type GiftData } from "./gift-form";

export type Recipient = { name: string; participant_id: string };
export function DrawResult({
  recipient,
  gifts,
  active,
  hasDraw,
  cancelled = false,
  pending,
  onReveal,
  decoration,
}: {
  recipient: Recipient | null;
  gifts: GiftData[];
  active: boolean;
  hasDraw: boolean;
  cancelled?: boolean;
  pending: boolean;
  onReveal: () => void;
  decoration?: ReactNode;
}) {
  const [hidden, setHidden] = useState(false);
  const [suggestionsHidden, setSuggestionsHidden] = useState(false);
  const visible = active && recipient && !hidden;
  const suggestions = recipient
    ? gifts.filter((g) => g.participant_id === recipient.participant_id)
    : [];
  return (
    <>
      <section className="reveal-card" aria-labelledby="draw-result-title">
        <div className="reveal-content">
          <h2 id="draw-result-title">Quem eu tirei?</h2>
          {!active ? (
            <span className="status">
              {cancelled
                ? "Sorteio cancelado · aguardando um novo sorteio"
                : hasDraw
                  ? "Sorteio invalidado · aguardando um novo sorteio"
                  : "Sorteio ainda não realizado"}
            </span>
          ) : recipient ? (
            <>
              {visible ? (
                <div className="revealed">
                  <Gift aria-hidden="true" />
                  <span className="recipient-name">{recipient.name}</span>
                </div>
              ) : (
                <p>Resultado oculto.</p>
              )}
              <div className="result-actions">
                <button
                  type="button"
                  className="cream"
                  onClick={() => setHidden((v) => !v)}
                  aria-expanded={!!visible}
                >
                  {hidden ? (
                    <Eye size={18} aria-hidden="true" />
                  ) : (
                    <EyeOff size={18} aria-hidden="true" />
                  )}
                  {hidden ? "Mostrar resultado" : "Esconder resultado"}
                </button>
                {visible && (
                  <button
                    type="button"
                    className="cream"
                    aria-expanded={!suggestionsHidden}
                    aria-controls="recipient-suggestions"
                    onClick={() => setSuggestionsHidden((v) => !v)}
                  >
                    {suggestionsHidden ? (
                      <Eye size={18} aria-hidden="true" />
                    ) : (
                      <EyeOff size={18} aria-hidden="true" />
                    )}
                    {suggestionsHidden
                      ? "Mostrar sugestões"
                      : "Esconder sugestões"}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p>O sorteio está disponível.</p>
              <button
                type="button"
                className="cream"
                disabled={pending}
                onClick={onReveal}
              >
                <Gift size={18} aria-hidden="true" />
                {pending
                  ? "Carregando resultado…"
                  : "Revelar meu amigo secreto"}
              </button>
            </>
          )}
        </div>
        {decoration}
      </section>
      <div id="recipient-suggestions">
        {visible && !suggestionsHidden && (
          <section
            className="card recipient-suggestions"
            aria-labelledby="recipient-suggestions-title"
          >
            <div className="recipient-heading">
              <div>
                <span className="recipient-label">Pessoa sorteada</span>
                <h2 id="recipient-suggestions-title">
                  Sugestões de {recipient.name}
                </h2>
              </div>
              <span className="count">
                {suggestions.length}{" "}
                {suggestions.length === 1 ? "sugestão" : "sugestões"}
              </span>
            </div>
            {suggestions.length ? (
              <div className="recipient-gift-grid">
                {suggestions.map((g) => (
                  <article key={g.id} className="gift-row">
                    <GiftImage url={g.image_url} />
                    <div>
                      <strong>{g.description}</strong>
                      <GiftPrice gift={g} />
                      <GiftLink url={g.url} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="recipient-empty">
                Esta pessoa ainda não adicionou sugestões.
              </p>
            )}
          </section>
        )}
      </div>
    </>
  );
}
