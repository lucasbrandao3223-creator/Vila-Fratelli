import { z } from "zod";
import { normalizePhone, onlyDigits } from "@/lib/utils";

export const uuid = z.uuid({ message: "Identificador inválido." });
const text = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres.`);

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Informe um telefone com DDD (10 ou 11 dígitos)." });
      return z.NEVER;
    }
    return n;
  });

export const emailSchema = z.string().trim().toLowerCase().max(120).pipe(z.email({ message: "E-mail inválido." }));
export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .optional()
  .transform((v) => v || undefined)
  .pipe(z.email({ message: "E-mail inválido." }).optional());

export const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(128, "Senha muito longa.")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Use letras e números na senha.");

export const lineConfigSchema = z.object({
  productId: uuid,
  quantity: z.number().int("Quantidade inválida.").min(1).max(99),
  sizeId: uuid.nullish(),
  flavorIds: z.array(uuid).max(4).optional(),
  optionIds: z.array(uuid).max(30).optional(),
  removedIngredients: z.array(text(60)).max(30).optional(),
  notes: text(200).optional(),
  combo: z.array(z.object({ flavorIds: z.array(uuid).max(4) })).max(6).optional(),
});
export type LineConfigInput = z.infer<typeof lineConfigSchema>;

export const quoteSchema = z.object({
  items: z.array(lineConfigSchema).max(50, "Carrinho com itens demais."),
  fulfillment: z.enum(["delivery", "pickup"]).optional(),
  neighborhoodId: uuid.nullish(),
  /** bairro digitado (só vale enquanto não há bairros cadastrados) */
  neighborhoodName: text(80).nullish(),
  couponCode: text(40).optional(),
  rewardId: uuid.nullish(),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const addressSchema = z.object({
  cep: z
    .string()
    .trim()
    .optional()
    .transform((v) => onlyDigits(v) || undefined)
    .refine((v) => !v || v.length === 8, "CEP inválido."),
  street: text(160).min(3, "Informe a rua."),
  number: text(20).min(1, "Informe o número."),
  complement: text(80).optional(),
  neighborhoodId: uuid.nullish(),
  neighborhoodName: text(80).optional(),
  reference: text(120).optional(),
});

export const checkoutSchema = z
  .object({
    idempotencyKey: z.string().min(16).max(100),
    items: z.array(lineConfigSchema).min(1, "Seu carrinho está vazio.").max(50),
    customer: z.object({
      name: text(80).min(3, "Informe seu nome completo."),
      phone: phoneSchema,
      email: optionalEmail,
    }),
    fulfillment: z.enum(["delivery", "pickup"]),
    address: addressSchema.optional(),
    scheduledFor: z.iso.datetime({ offset: true }).nullish(),
    paymentMethod: z.enum(["pix", "pix_on_delivery", "cash", "card_on_delivery", "online"]),
    /** Obrigatório quando o carrinho tem bebida alcoólica. */
    ageConfirmed: z.boolean().optional(),
    changeForCents: z.number().int().min(0).max(10_000_00).nullish(),
    couponCode: text(40).optional(),
    rewardId: uuid.nullish(),
    notes: text(300).optional(),
    saveAddress: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.fulfillment === "delivery" && !v.address) ctx.addIssue({ code: "custom", path: ["address"], message: "Informe o endereço de entrega." });
  });
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export function firstError(err: z.ZodError) {
  return err.issues[0]?.message ?? "Dados inválidos.";
}
export function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = i.path.join(".");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
