export const env = {
  port: Number(process.env.PORT ?? 3333),
  defaultStoreId: process.env.DEFAULT_STORE_ID ?? "store-001",
  orderTtlMs: Number(process.env.ORDER_TTL_MS ?? 5 * 60 * 1000)
};
