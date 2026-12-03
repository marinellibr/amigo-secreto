"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Gift,
  Link as LinkIcon,
  LoaderCircle,
  Plus,
  X,
  ExternalLink,
} from "lucide-react";
import type { ProductMetadata } from "@/lib/product";
import { productImage } from "@/lib/product-image";

export type GiftData = {
  id: string;
  participant_id: string;
  description: string;
  url: string | null;
  image_url?: string | null;
  price?: number | null;
  currency?: string | null;
  price_checked_at?: string | null;
};
export function GiftLink({ url }: { url: string | null }) {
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
export function GiftImage({
  url,
  large = false,
}: {
  url?: string | null;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const safeUrl = url ? productImage(url) : null;
  return safeUrl && !failed ? (
    <img
      className={large ? "product-photo preview-photo" : "product-photo"}
      src={safeUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="gift-mini">
      <Gift size={22} />
    </span>
  );
}
export function GiftPrice({
  gift,
}: {
  gift: Pick<GiftData, "price" | "currency">;
}) {
  return gift.price != null && gift.currency ? (
    <p className="product-price">
      {new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: gift.currency,
      }).format(Number(gift.price))}
      <small>Preço de referência · pode mudar na loja</small>
    </p>
  ) : null;
}
export function GiftForm({
  editing,
  pending,
  onSave,
  onCancel,
}: {
  editing: GiftData | null;
  pending: boolean;
  onSave: (body: Record<string, unknown>, done: () => void) => void;
  onCancel: () => void;
}) {
  const [description, setDescription] = useState(editing?.description || "");
  const [url, setUrl] = useState(editing?.url || "");
  const [product, setProduct] = useState<Pick<
    GiftData,
    "image_url" | "price" | "currency"
  > | null>(editing?.image_url || editing?.price != null ? editing : null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [applied, setApplied] = useState(false);
  const [importProduct, setImportProduct] = useState(true);
  const descriptionRef = useRef(description);
  const nameEdited = useRef(Boolean(editing?.description));
  descriptionRef.current = description;
  const skipInitial = useRef(editing?.url || "");
  useEffect(() => {
    if (url === skipInitial.current && retry === 0) return;
    if (!url.trim()) {
      setLoading(false);
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(url);
      if (!["https:", "http:"].includes(parsed.protocol)) return;
    } catch {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setNotice("");
      try {
        const response = await fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            action: "gift-extract",
            url,
            refresh: retry > 0,
          }),
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok)
          throw new Error(data.error || "Não foi possível consultar a loja.");
        const result = data.product as ProductMetadata;
        setProduct((previous) => ({
          ...result,
          image_url: result.image_url ?? previous?.image_url ?? null,
          price: result.price ?? previous?.price ?? null,
          currency:
            result.price != null
              ? result.currency
              : (previous?.currency ?? null),
        }));
        setApplied(true);
        if (
          result.description &&
          (!nameEdited.current || !descriptionRef.current.trim())
        )
          setDescription(result.description);
        setNotice(
          !result.description && result.image_url
            ? descriptionRef.current.trim()
              ? "Encontrei a imagem. Confira antes de salvar."
              : "Encontrei a imagem. Preencha o nome do presente para adicionar."
            : result.price != null
              ? "Dados encontrados! Confira o nome, a foto e o preço antes de adicionar."
              : "Encontrei dados da página, mas ela não informou o preço. Confira a sugestão antes de adicionar.",
        );
      } catch {
        if (!controller.signal.aborted)
          setNotice(
            "Não foi possível preencher as informações pelo link. Preencha o nome ou a descrição do presente no campo abaixo. Inclua tamanho, cor ou outros detalhes importantes. Você pode adicionar o presente mesmo sem foto ou preço.",
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 650);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, retry]);
  function changeUrl(value: string) {
    setUrl(value);
    setProduct(null);
    setApplied(false);
    setNotice("");
    setLoading(false);
    setImportProduct(true);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    onSave(
      {
        id: editing?.id,
        description,
        url,
        image_url: product?.image_url || null,
        price: product?.price ?? null,
        currency: product?.currency || null,
        import_product: importProduct,
      },
      () => {
        setDescription("");
        nameEdited.current = false;
        setUrl("");
        setProduct(null);
        setNotice("");
        setApplied(false);
        setImportProduct(true);
      },
    );
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="url">
        <LinkIcon size={16} /> Link do presente <span>(opcional)</span>
      </label>
      <input
        id="url"
        name="url"
        type="url"
        maxLength={2048}
        value={url}
        onChange={(e) => changeUrl(e.target.value)}
        placeholder="Cole um link para preencher automaticamente"
        aria-describedby="product-help product-notice"
      />
      <p id="product-help" className="field-help">
        Amazon, Mercado Livre e outras lojas compatíveis. Você também pode
        cadastrar sem link.
      </p>
      {loading && (
        <p role="status" className="extract-status">
          <LoaderCircle size={18} className="spin" />
          Buscando informações do produto…
        </p>
      )}
      <p id="product-notice" role="status" className="extract-notice">
        {notice}
      </p>
      {product && (
        <div className="product-preview">
          <GiftImage url={product.image_url} large />
          <div>
            <strong>{description || "Sugestão encontrada"}</strong>
            <GiftPrice gift={product} />
            {!product.image_url && (
              <small>A loja não forneceu uma foto compatível.</small>
            )}
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setProduct(null);
                setImportProduct(false);
                setApplied(false);
                setNotice(
                  "Foto e preço removidos. O nome e o link foram mantidos.",
                );
              }}
            >
              <X size={16} />
              Remover foto e preço
            </button>
          </div>
        </div>
      )}
      {url && !loading && !applied && (
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setImportProduct(true);
            setRetry((v) => v + 1);
          }}
        >
          Tentar preencher pelo link
        </button>
      )}
      <label htmlFor="description">Nome ou descrição do presente</label>
      <input
        id="description"
        name="description"
        maxLength={200}
        required
        value={description}
        onChange={(e) => {
          nameEdited.current = true;
          setDescription(e.target.value);
        }}
        placeholder="Ex.: um livro de ficção, camiseta tamanho M…"
      />
      <button disabled={pending || loading} className="primary wide">
        <Plus size={17} />
        {editing ? "Salvar alteração" : "Adicionar à minha lista"}
      </button>
      {editing && (
        <button type="button" className="quiet wide" onClick={onCancel}>
          Cancelar edição
        </button>
      )}
    </form>
  );
}
