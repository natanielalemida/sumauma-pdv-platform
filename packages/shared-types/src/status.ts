export const ORDER_STATUSES = [
  "CREATED",
  "WAITING_POS",
  "SENT_TO_POS",
  "PROCESSING_PAYMENT",
  "WAITING_CARD",
  "WAITING_PIX",
  "APPROVED",
  "DECLINED",
  "CANCELED",
  "ERROR",
  "EXPIRED"
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const FINAL_ORDER_STATUSES: OrderStatus[] = [
  "APPROVED",
  "DECLINED",
  "CANCELED",
  "ERROR",
  "EXPIRED"
];

export function isFinalOrderStatus(status: OrderStatus): boolean {
  return FINAL_ORDER_STATUSES.includes(status);
}
