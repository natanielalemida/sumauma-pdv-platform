import type { PaymentOrder } from "@sumauma-pdv/shared-types";
import type { PosApiClient } from "../../services/api/PosApiClient";
import type { PaymentProcessor } from "../payment-processor/PaymentProcessor";

type ListenerEvents = {
  onStatus?: (message: string) => void;
  onOrder?: (order: PaymentOrder) => void;
  onError?: (error: Error) => void;
};

export class OrderListener {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private active = false;

  constructor(
    private readonly api: PosApiClient,
    private readonly processor: PaymentProcessor,
    private readonly intervalMs: number,
    private readonly events: ListenerEvents = {}
  ) {}

  start() {
    if (this.timer) {
      return;
    }

    this.active = true;
    this.events.onStatus?.("Consultando ordens pendentes.");
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    void this.tick();
  }

  stop() {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  isBusy() {
    return this.running;
  }

  private async tick() {
    if (!this.active) {
      return;
    }

    if (this.running) {
      return;
    }

    this.running = true;
    try {
      const [nextOrder] = await this.api.getPendingOrders();
      if (!this.active) {
        return;
      }

      if (!nextOrder) {
        this.events.onStatus?.("Nenhuma ordem pendente.");
        return;
      }

      const claimedOrder = await this.api.claimOrder(nextOrder.id);
      if (!this.active) {
        return;
      }

      this.events.onOrder?.(claimedOrder);
      await this.processor.process(claimedOrder);
    } catch (error) {
      this.events.onError?.(
        error instanceof Error ? error : new Error("Falha desconhecida no listener.")
      );
    } finally {
      this.running = false;
    }
  }
}
