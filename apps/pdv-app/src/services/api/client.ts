import type {
  CreateOrderInput,
  PaymentOrder,
  Product
} from "@sumauma-pdv/shared-types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export async function listProducts(): Promise<Product[]> {
  return request<Product[]>("/products");
}

export async function createOrder(input: CreateOrderInput): Promise<PaymentOrder> {
  return request<PaymentOrder>("/orders", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function getOrder(orderId: string): Promise<PaymentOrder> {
  return request<PaymentOrder>(`/orders/${orderId}`);
}

export async function cancelOrder(orderId: string): Promise<PaymentOrder> {
  return request<PaymentOrder>(`/orders/${orderId}/cancel`, {
    method: "POST"
  });
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`API ${response.status}: ${body}`);
  }

  return response.json() as Promise<T>;
}
