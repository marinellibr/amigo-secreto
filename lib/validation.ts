import { z } from "zod";
import { productImage } from "./product";
export const giftSchema = z.object({
  description: z.string().trim().min(1).max(200),
  url: z
    .union([
      z.literal(""),
      z.url().refine((v) => ["http:", "https:"].includes(new URL(v).protocol)),
    ])
    .refine((v) => v.length <= 2048)
    .default(""),
  image_url: z
    .string()
    .max(2048)
    .refine((v) => productImage(v) !== null)
    .transform((v) => productImage(v)!)
    .nullable()
    .optional(),
  price: z.number().finite().min(0).max(99999999.99).nullable().optional(),
  currency: z.enum(["BRL", "USD", "EUR"]).nullable().optional(),
});
export const giftDraftSchema = giftSchema.extend({
  description: z.string().trim().max(200),
});
export type GiftDraft = z.infer<typeof giftDraftSchema>;
export const nameSchema = z.string().trim().min(1).max(80);
export const uuid = z.uuid();
