export function productImage(value: string, base?: string): string | null {
  if (!value.trim()) return null;
  try {
    const u = new URL(value, base);
    // Legacy social tags often use HTTP even when the CDN also serves HTTPS.
    if (u.protocol === "http:") u.protocol = "https:";
    const host = u.hostname.toLowerCase();
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      u.href.length > 2048 ||
      !host.includes(".") ||
      /^[\d.]+$/.test(host) ||
      host.includes(":") ||
      /(?:^|\.)(localhost|local|internal|lan|home|example|invalid|test)$/.test(
        host,
      )
    )
      return null;
    // Images load directly in the browser, without referrer or application credentials.
    // Do not discard valid product photos merely because a store uses another CDN.
    return u.href;
  } catch {
    return null;
  }
}
