import type {
  OrderStatus,
  PaymentOrder,
  PaymentResult
} from "@sumauma-pdv/shared-types";

export class PosApiClient {
  private readonly localReverseBaseUrl = "http://127.0.0.1:3333";

  constructor(
    private readonly baseUrl: string,
    private readonly posDeviceId: string
  ) {}

  async getPendingOrders(): Promise<PaymentOrder[]> {
    return this.request<PaymentOrder[]>(
      `/pos/orders/pending?posDeviceId=${encodeURIComponent(this.posDeviceId)}`
    );
  }

  async claimOrder(orderId: string): Promise<PaymentOrder> {
    return this.request<PaymentOrder>(`/orders/${orderId}/claim`, {
      method: "POST",
      body: JSON.stringify({ posDeviceId: this.posDeviceId })
    });
  }

  async updateStatus(
    orderId: string,
    status: OrderStatus,
    message?: string
  ): Promise<PaymentOrder> {
    return this.request<PaymentOrder>(`/orders/${orderId}/status`, {
      method: "POST",
      body: JSON.stringify({ status, actor: "POS", message })
    });
  }

  async sendPaymentResult(result: PaymentResult): Promise<PaymentOrder> {
    return this.request<PaymentOrder>(`/payments/${result.orderId}/result`, {
      method: "POST",
      body: JSON.stringify(result)
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const requestInit = {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
        ...(init.headers ?? {})
      }
    };

    let response: Response;
    try {
      response = await fetch(`${this.localReverseBaseUrl}${path}`, requestInit);
    } catch (error) {
      response = await fetch(`${this.baseUrl}${path}`, requestInit);
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Backend ${response.status}: ${body}`);
    }

    return response.json() as Promise<T>;
  }
}
