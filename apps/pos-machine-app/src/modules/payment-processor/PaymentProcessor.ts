import type {
  PaymentOrder,
  PaymentProvider,
  PaymentResult
} from "@sumauma-pdv/shared-types";
import type { PosApiClient } from "../../services/api/PosApiClient";

export class PaymentProcessor {
  constructor(
    private readonly api: PosApiClient,
    private readonly provider: PaymentProvider,
    private readonly onStatus?: (message: string) => void
  ) {}

  async process(order: PaymentOrder): Promise<void> {
    await this.api.updateStatus(order.id, "PROCESSING_PAYMENT", "Pagamento iniciado na POS.");
    this.onStatus?.("Processando pagamento.");

    const waitingStatus = order.paymentMethod === "PIX" ? "WAITING_PIX" : "WAITING_CARD";
    const waitingMessage =
      order.paymentMethod === "PIX"
        ? "Aguardando leitura do QR Code Pix."
        : "Aproxime o celular ou cartao.";

    await this.api.updateStatus(
      order.id,
      waitingStatus,
      waitingMessage
    );
    this.onStatus?.(waitingMessage);

    let authorizationTimer: ReturnType<typeof setTimeout> | undefined;
    if (order.paymentMethod !== "PIX") {
      authorizationTimer = setTimeout(() => {
        this.onStatus?.("Leitura enviada. Aguardando autorizacao da Stone.");
      }, 8000);
    }

    try {
      let result: PaymentResult;
      try {
        result = await this.provider.pay({
          orderId: order.id,
          amount: order.amount,
          paymentMethod: order.paymentMethod,
          installments: order.installments
        });
      } finally {
        if (authorizationTimer) {
          clearTimeout(authorizationTimer);
        }
      }

      await this.api.sendPaymentResult(result);

      if (result.status === "APPROVED") {
        this.onStatus?.("Imprimindo comprovante.");
        try {
          await this.provider.reprint?.();
          this.onStatus?.("Comprovante impresso.");
        } catch (printError) {
          this.onStatus?.(
            printError instanceof Error
              ? `Pagamento aprovado. Falha ao imprimir: ${printError.message}`
              : "Pagamento aprovado. Falha ao imprimir comprovante."
          );
        }
      } else if (result.status === "DECLINED") {
        this.onStatus?.("Pagamento recusado.");
      } else if (result.status === "CANCELED") {
        this.onStatus?.("Pagamento cancelado.");
      } else {
        this.onStatus?.(result.message || "Erro na transacao.");
      }
    } catch (error) {
      if (authorizationTimer) {
        clearTimeout(authorizationTimer);
      }
      await this.api.sendPaymentResult({
        orderId: order.id,
        status: "ERROR",
        paymentMethod: order.paymentMethod,
        amount: order.amount,
        paidAt: new Date().toISOString(),
        message: error instanceof Error ? error.message : "Erro desconhecido na POS."
      });
      this.onStatus?.("Erro na transacao.");
    }
  }
}
