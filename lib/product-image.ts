export const imageHosts = [
  "media-amazon.com",
  "ssl-images-amazon.com",
  "mlstatic.com",
  "mlcdn.com.br",
  "magazineluiza.com.br",
  "kabum.com.br",
  "magalu.com",
  "americanas.com.br",
  "b2w.io",
  "susercontent.com",
  "alicdn.com",
];

export function productImage(value: string, base?: string): string | null {
  if (!value.trim()) return null;
  try {
    const u = new URL(value, base);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      u.href.length > 2048
    )
      return null;
    return imageHosts.some(
      (host) => u.hostname === host || u.hostname.endsWith(`.${host}`),
    )
      ? u.href
      : null;
  } catch {
    return null;
  }
}
