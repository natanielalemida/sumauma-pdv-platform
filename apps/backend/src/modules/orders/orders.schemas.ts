import { PAYMENT_METHODS, ORDER_STATUSES } from "@sumauma-pdv/shared-types";
import { z } from "zod";

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPrice: z.number().positive()
});

export const createOrderSchema = z.object({
  idempotencyKey: z.string().min(8),
  storeId: z.string().optional(),
  deviceId: z.string().min(1),
  posDeviceId: z.string().optional(),
  amount: z.number().positive(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  installments: z.number().int().positive().default(1),
  items: z.array(cartItemSchema).min(1)
});

export const updateStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  actor: z.enum(["PDV", "POS", "BACKEND", "SYSTEM"]).default("BACKEND"),
  message: z.string().optional()
});
