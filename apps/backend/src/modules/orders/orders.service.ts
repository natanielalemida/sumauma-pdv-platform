import {
  type CreateOrderInput,
  FINAL_ORDER_STATUSES,
  type OrderStatus,
  type PaymentOrder,
  type UpdateOrderStatusInput,
  isFinalOrderStatus
} from "@sumauma-pdv/shared-types";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import { auditLog } from "../../shared/logger.js";
import { ordersRepository } from "./orders.repository.js";

function nowIso() {
  return new Date().toISOString();
}

function expireIfNeeded(order: PaymentOrder): PaymentOrder {
  if (isFinalOrderStatus(order.status)) {
    return order;
  }

  if (Date.now() <= new Date(order.expiresAt).getTime()) {
    return order;
  }

  return updateStatus(order.id, {
    status: "EXPIRED",
    actor: "SYSTEM",
    message: "Ordem expirada por timeout."
  });
}

export function createOrder(input: CreateOrderInput): PaymentOrder {
  const previous = ordersRepository.findByIdempotencyKey(input.idempotencyKey);
  if (previous) {
    auditLog("info", "order_idempotent_replay", {
      orderId: previous.id,
      idempotencyKey: input.idempotencyKey
    });
    return expireIfNeeded(previous);
  }

  const at = nowIso();
  const order: PaymentOrder = {
    id: `order-${randomUUID()}`,
    idempotencyKey: input.idempotencyKey,
    storeId: input.storeId ?? env.defaultStoreId,
    deviceId: input.deviceId,
    posDeviceId: input.posDeviceId,
    amount: input.amount,
    paymentMethod: input.paymentMethod,
    installments: input.installments ?? 1,
    items: input.items,
    status: "WAITING_POS",
    createdAt: at,
    updatedAt: at,
    expiresAt: new Date(Date.now() + env.orderTtlMs).toISOString(),
    statusHistory: [
      {
        status: "WAITING_POS",
        at,
        by: "PDV",
        message: "Ordem criada e aguardando maquina POS."
      }
    ]
  };

  auditLog("info", "order_created", {
    orderId: order.id,
    amount: order.amount,
    paymentMethod: order.paymentMethod,
    deviceId: order.deviceId,
    posDeviceId: order.posDeviceId
  });

  return ordersRepository.save(order);
}

export function getOrder(id: string): PaymentOrder {
  const order = ordersRepository.findById(id);
  if (!order) {
    throw new AppError(404, "Ordem nao encontrada.", "ORDER_NOT_FOUND");
  }

  return expireIfNeeded(order);
}

export function listPendingOrders(posDeviceId?: string): PaymentOrder[] {
  return ordersRepository
    .list()
    .map(expireIfNeeded)
    .filter((order) => {
      if (order.status !== "WAITING_POS") {
        return false;
      }
      return !posDeviceId || !order.posDeviceId || order.posDeviceId === posDeviceId;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function claimOrder(id: string, posDeviceId: string): PaymentOrder {
  const order = getOrder(id);

  if (FINAL_ORDER_STATUSES.includes(order.status)) {
    throw new AppError(409, "Ordem ja finalizada.", "ORDER_FINALIZED");
  }

  if (order.status !== "WAITING_POS") {
    throw new AppError(409, "Ordem ja assumida ou em processamento.", "ORDER_NOT_CLAIMABLE");
  }

  if (order.posDeviceId && order.posDeviceId !== posDeviceId) {
    throw new AppError(403, "Ordem direcionada a outra maquina.", "POS_DEVICE_MISMATCH");
  }

  order.claimedBy = posDeviceId;
  order.claimedAt = nowIso();
  order.posDeviceId = posDeviceId;

  auditLog("info", "order_claimed", { orderId: order.id, posDeviceId });
  return updateStatus(order.id, {
    status: "SENT_TO_POS",
    actor: "POS",
    message: `Ordem assumida pela maquina ${posDeviceId}.`
  });
}

export function updateStatus(id: string, input: UpdateOrderStatusInput): PaymentOrder {
  const order = ordersRepository.findById(id);
  if (!order) {
    throw new AppError(404, "Ordem nao encontrada.", "ORDER_NOT_FOUND");
  }

  if (isFinalOrderStatus(order.status) && order.status !== input.status) {
    throw new AppError(409, "Ordem ja esta em status final.", "ORDER_FINALIZED");
  }

  const at = nowIso();
  order.status = input.status as OrderStatus;
  order.updatedAt = at;
  order.statusHistory.push({
    status: input.status as OrderStatus,
    at,
    by: input.actor,
    message: input.message
  });

  auditLog("info", "order_status_updated", {
    orderId: order.id,
    status: order.status,
    actor: input.actor,
    message: input.message
  });

  return ordersRepository.save(order);
}

export function cancelOrder(id: string): PaymentOrder {
  const order = getOrder(id);
  if (isFinalOrderStatus(order.status)) {
    return order;
  }

  return updateStatus(id, {
    status: "CANCELED",
    actor: "PDV",
    message: "Ordem cancelada pelo PDV."
  });
}
