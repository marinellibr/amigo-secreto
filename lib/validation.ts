import { z } from "zod";
export const giftSchema = z.object({
  description: z.string().trim().min(1).max(200),
  url: z
    .union([
      z.literal(""),
      z.url().refine((v) => ["http:", "https:"].includes(new URL(v).protocol)),
    ])
    .default(""),
});
export const nameSchema = z.string().trim().min(1).max(80);
export const uuid = z.uuid();
