import type { PaymentResult } from "@sumauma-pdv/shared-types";
import { AppError } from "../../shared/errors.js";
import { auditLog } from "../../shared/logger.js";
import { getOrder, updateStatus } from "../orders/orders.service.js";
import { ordersRepository } from "../orders/orders.repository.js";

export function registerPaymentResult(orderId: string, result: PaymentResult) {
  const order = getOrder(orderId);

  if (order.result?.transactionId && result.transactionId === order.result.transactionId) {
    auditLog("info", "payment_result_idempotent_replay", {
      orderId,
      transactionId: result.transactionId
    });
    return order;
  }

  if (order.amount !== result.amount) {
    throw new AppError(409, "Valor pago diferente do valor da ordem.", "AMOUNT_MISMATCH");
  }

  order.result = result;
  ordersRepository.save(order);

  const updated = updateStatus(orderId, {
    status: result.status,
    actor: "POS",
    message: result.message
  });

  auditLog("info", "payment_result_registered", {
    orderId,
    status: result.status,
    transactionId: result.transactionId,
    nsu: result.nsu,
    authorizationCode: result.authorizationCode
  });

  return updated;
}
