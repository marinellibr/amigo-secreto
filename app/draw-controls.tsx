"use client";
import { Gift, XCircle } from "lucide-react";

export function DrawControls({
  hasDraw,
  active,
  participantCount,
  revealed,
  pending,
  onAction,
}: {
  hasDraw: boolean;
  active: boolean;
  participantCount: number;
  revealed: number;
  pending: boolean;
  onAction: (action: "draw" | "draw-cancel") => void;
}) {
  return (
    <div className="draw-controls">
      <button
        type="button"
        className="primary"
        disabled={pending || participantCount < 2}
        onClick={() => {
          const message = hasDraw
            ? `Tem certeza que deseja refazer o sorteio de todos?${revealed > 0 ? ` ${revealed} pessoa(s) já visualizaram o resultado.` : ""} Os resultados atuais serão invalidados.`
            : "Tem certeza que deseja realizar o sorteio?";
          if (window.confirm(message)) onAction("draw");
        }}
      >
        <Gift size={18} aria-hidden="true" />
        {hasDraw ? "Refazer sorteio" : "Realizar sorteio"}
      </button>
      <button
        type="button"
        className="cancel-draw"
        disabled={pending || !active}
        onClick={() => {
          if (
            window.confirm(
              "Tem certeza que deseja cancelar o sorteio atual? Os resultados deixarão de estar disponíveis.",
            )
          )
            onAction("draw-cancel");
        }}
      >
        <XCircle size={18} aria-hidden="true" />
        Cancelar sorteio
      </button>
    </div>
  );
}
