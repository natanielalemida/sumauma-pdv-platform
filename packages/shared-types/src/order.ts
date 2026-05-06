import type { PaymentMethod, PaymentResult } from "./payment.js";
import type { CartItem } from "./product.js";
import type { OrderStatus } from "./status.js";

export type OrderStatusHistoryEntry = {
  status: OrderStatus;
  at: string;
  by: "PDV" | "POS" | "BACKEND" | "SYSTEM";
  message?: string;
};

export type PaymentOrder = {
  id: string;
  idempotencyKey: string;
  storeId: string;
  deviceId: string;
  posDeviceId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  installments: number;
  items: CartItem[];
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  claimedBy?: string;
  claimedAt?: string;
  result?: PaymentResult;
  statusHistory: OrderStatusHistoryEntry[];
};

export type CreateOrderInput = {
  idempotencyKey: string;
  storeId?: string;
  deviceId: string;
  posDeviceId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  installments?: number;
  items: CartItem[];
};

export type UpdateOrderStatusInput = {
  status: OrderStatus;
  actor: OrderStatusHistoryEntry["by"];
  message?: string;
};
