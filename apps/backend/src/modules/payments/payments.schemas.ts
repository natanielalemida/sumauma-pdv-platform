import { PAYMENT_METHODS } from "@sumauma-pdv/shared-types";
import { z } from "zod";

const optionalSdkString = z.preprocess(
  (value) => (value === null || value === "" ? undefined : value),
  z.string().optional()
);

export const paymentResultSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum(["APPROVED", "DECLINED", "CANCELED", "ERROR"]),
  transactionId: optionalSdkString,
  nsu: optionalSdkString,
  authorizationCode: optionalSdkString,
  paymentMethod: z.enum(PAYMENT_METHODS),
  amount: z.number().positive(),
  paidAt: z.string().datetime(),
  message: z.string().min(1),
  provider: z.enum(["STONE", "CIELO", "PAGSEGURO"]).optional(),
  raw: z.unknown().optional()
});
