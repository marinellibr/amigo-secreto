const requests = new Map<string, { count: number; until: number }>();
export function canExtract(user: string, now = Date.now(), limit = 6) {
  if (requests.size > 1000)
    for (const [key, v] of requests) if (v.until <= now) requests.delete(key);
  const current = requests.get(user);
  if (!current || current.until <= now) {
    requests.set(user, { count: 1, until: now + 60000 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count++;
  return true;
}
