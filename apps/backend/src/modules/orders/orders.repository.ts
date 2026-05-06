import type { PaymentOrder } from "@sumauma-pdv/shared-types";

export class OrdersRepository {
  private orders = new Map<string, PaymentOrder>();
  private idempotencyIndex = new Map<string, string>();

  save(order: PaymentOrder) {
    this.orders.set(order.id, order);
    this.idempotencyIndex.set(order.idempotencyKey, order.id);
    return order;
  }

  findById(id: string) {
    return this.orders.get(id);
  }

  findByIdempotencyKey(idempotencyKey: string) {
    const id = this.idempotencyIndex.get(idempotencyKey);
    return id ? this.findById(id) : undefined;
  }

  list() {
    return [...this.orders.values()];
  }
}

export const ordersRepository = new OrdersRepository();
