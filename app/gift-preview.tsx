"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GiftImage, GiftLink, GiftPrice, type GiftData } from "./gift-form";
import type { ProductMetadata } from "@/lib/product";

const requests = new Map<
  string,
  { until: number; promise: Promise<ProductMetadata> }
>();
let running = 0;
const queue: Array<() => void> = [];
async function queued<T>(task: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((resolve) => queue.push(resolve));
  else running++;
  try {
    return await task();
  } finally {
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}
async function lookup(
  gift: GiftData,
  refresh: boolean,
): Promise<ProductMetadata> {
  const key = `${gift.id}:${gift.url}`;
  const cached = requests.get(key);
  if (!refresh && cached && cached.until > Date.now()) return cached.promise;
  if (requests.size >= 128) requests.delete(requests.keys().next().value!);
  const entry = {
    until: Date.now() + 10 * 60_000,
    promise: queued(async () => {
      const response = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "gift-preview", id: gift.id, refresh }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Não foi possível buscar a foto.");
      return data.product as ProductMetadata;
    }),
  };
  requests.set(key, entry);
  entry.promise.catch(() => {
    entry.until = Date.now() + 60_000;
  });
  return entry.promise;
}

export function GiftPreview({
  gift,
  children,
}: {
  gift: GiftData;
  children?: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [product, setProduct] = useState<ProductMetadata | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preferPreview, setPreferPreview] = useState(!gift.image_url);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setProduct(null);
    setPreferPreview(!gift.image_url);
    setPhotoFailed(false);
    setError("");
  }, [gift.id, gift.url, gift.image_url]);
  useEffect(() => {
    if (!preferPreview || !gift.url) return;
    let disposed = false,
      started = false;
    const run = async () => {
      if (started) return;
      started = true;
      setLoading(true);
      setError("");
      try {
        const result = await lookup(gift, retry > 0);
        if (!disposed) {
          setProduct(result);
          setPhotoFailed(false);
          if (!result.image_url)
            setError("A página não forneceu uma foto do produto.");
        }
      } catch (e) {
        if (!disposed)
          setError(
            e instanceof Error ? e.message : "Não foi possível buscar a foto.",
          );
      } finally {
        if (!disposed) setLoading(false);
      }
    };
    if (retry > 0) {
      void run();
      return () => {
        disposed = true;
      };
    }
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        void run();
      }
    });
    if (element.current) observer.observe(element.current);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [gift.id, gift.url, preferPreview, retry]);
  const image = preferPreview ? product?.image_url : gift.image_url;
  const price = {
    price: gift.price ?? product?.price,
    currency: gift.price != null ? gift.currency : product?.currency,
  };
  return (
    <div className="gift-preview-row" ref={element}>
      <GiftImage
        key={`${image || "empty"}:${retry}`}
        url={image}
        onUnavailable={() => {
          setPhotoFailed(true);
          setPreferPreview(true);
        }}
      />
      <div className="gift-preview-info">
        <strong>{gift.description}</strong>
        <GiftPrice gift={price} />
        <GiftLink url={gift.url} />
        {loading && (
          <small className="photo-status" role="status">
            Buscando foto…
          </small>
        )}
        {!loading && (error || photoFailed) && (
          <small className="photo-status" role="status">
            {photoFailed
              ? "Não foi possível carregar a imagem fornecida pela loja."
              : error}
          </small>
        )}
        {gift.url && !loading && (!image || photoFailed) && (
          <button
            type="button"
            className="quiet photo-retry"
            onClick={() => {
              setPreferPreview(true);
              setRetry((v) => v + 1);
            }}
          >
            Tentar buscar foto
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
