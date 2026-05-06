import type { OrderStatus } from "./status.js";

export const PAYMENT_METHODS = ["PIX", "DEBIT", "CREDIT"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type PaymentProviderName = "STONE" | "CIELO" | "PAGSEGURO";

export type PaymentResult = {
  orderId: string;
  status: Extract<OrderStatus, "APPROVED" | "DECLINED" | "CANCELED" | "ERROR">;
  transactionId?: string;
  nsu?: string;
  authorizationCode?: string;
  paymentMethod: PaymentMethod;
  amount: number;
  paidAt: string;
  message: string;
  provider?: PaymentProviderName;
  raw?: unknown;
};

export type PaymentProviderOrder = {
  orderId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  installments: number;
};

export interface PaymentProvider {
  initialize(): Promise<void>;
  pay(order: PaymentProviderOrder): Promise<PaymentResult>;
  reprint?(orderId?: string): Promise<void>;
}
