import { randomInt } from "node:crypto";
export function circleDraw(ids: string[]) {
  if (ids.length < 2 || new Set(ids).size !== ids.length)
    throw new Error("Participantes insuficientes ou duplicados.");
  const shuffled = [...ids];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.map((giver, i) => ({
    giver,
    recipient: shuffled[(i + 1) % shuffled.length],
  }));
}
