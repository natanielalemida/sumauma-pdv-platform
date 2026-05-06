import { Router } from "express";
import { products } from "./modules/products/products.service.js";
import { asyncHandler } from "./shared/errors.js";
import { createOrderSchema, updateStatusSchema } from "./modules/orders/orders.schemas.js";
import {
  cancelOrder,
  claimOrder,
  createOrder,
  getOrder,
  listPendingOrders,
  updateStatus
} from "./modules/orders/orders.service.js";
import { paymentResultSchema } from "./modules/payments/payments.schemas.js";
import { registerPaymentResult } from "./modules/payments/payments.service.js";

export const routes = Router();

routes.get("/health", (_req, res) => {
  res.json({ ok: true, at: new Date().toISOString() });
});

routes.get("/products", (_req, res) => {
  res.json(products);
});

routes.post(
  "/orders",
  asyncHandler(async (req, res) => {
    const input = createOrderSchema.parse(req.body);
    const order = createOrder(input);
    res.status(201).json(order);
  })
);

routes.get(
  "/orders/:id",
  asyncHandler(async (req, res) => {
    res.json(getOrder(req.params.id));
  })
);

routes.get("/pos/orders/pending", (req, res) => {
  const posDeviceId =
    typeof req.query.posDeviceId === "string" ? req.query.posDeviceId : undefined;
  res.json(listPendingOrders(posDeviceId));
});

routes.post(
  "/orders/:id/claim",
  asyncHandler(async (req, res) => {
    const posDeviceId = String(req.body?.posDeviceId ?? "");
    if (!posDeviceId) {
      res.status(400).json({ code: "POS_DEVICE_REQUIRED", message: "posDeviceId obrigatorio." });
      return;
    }
    res.json(claimOrder(req.params.id, posDeviceId));
  })
);

routes.post(
  "/orders/:id/status",
  asyncHandler(async (req, res) => {
    const input = updateStatusSchema.parse(req.body);
    res.json(updateStatus(req.params.id, input));
  })
);

routes.post(
  "/payments/:orderId/result",
  asyncHandler(async (req, res) => {
    const result = paymentResultSchema.parse(req.body);
    res.json(registerPaymentResult(req.params.orderId, result));
  })
);

routes.post(
  "/orders/:id/cancel",
  asyncHandler(async (req, res) => {
    res.json(cancelOrder(req.params.id));
  })
);

routes.post(
  "/orders/:id/reprint",
  asyncHandler(async (req, res) => {
    const order = getOrder(req.params.id);
    res.status(202).json({
      accepted: true,
      orderId: order.id,
      message: "Solicitacao registrada. O app POS deve executar reprint via sumauma-pos quando suportado."
    });
  })
);
