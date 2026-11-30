import type { ProductMetadata } from "./product";

export class ProductMetadataCache {
  private entries = new Map<
    string,
    { expires: number; promise: Promise<ProductMetadata> }
  >();
  constructor(private now: () => number = Date.now) {}
  load(
    key: string,
    loader: () => Promise<ProductMetadata>,
    refresh = false,
  ): Promise<ProductMetadata> {
    const current = this.entries.get(key);
    if (!refresh && current && current.expires > this.now())
      return current.promise;
    if (this.entries.size >= 128)
      this.entries.delete(this.entries.keys().next().value!);
    const entry = {
      expires: this.now() + 10 * 60_000,
      promise: Promise.resolve().then(loader),
    };
    this.entries.set(key, entry);
    entry.promise.catch(() => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
    });
    return entry.promise;
  }
}
