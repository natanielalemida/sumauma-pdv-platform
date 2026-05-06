import type {
  PaymentProvider,
  PaymentProviderOrder,
  PaymentResult
} from "@sumauma-pdv/shared-types";
import SumaumaPosSdk, {
  type DeviceType,
  type PaymentMethod as SumaumaPaymentMethod,
  type ProviderType,
  SANDBOX_STONE_CODE,
  type SdkMode
} from "@sumauma-pos/react-native";

type SumaumaPosProviderOptions = {
  deviceType: DeviceType;
  sdkMode: SdkMode;
  stoneCode?: string;
};

export class SumaumaPosProvider implements PaymentProvider {
  private initialized = false;

  constructor(private readonly options: SumaumaPosProviderOptions) {}

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    const detectedProvider = await SumaumaPosSdk.detectProvider();
    console.info(
      `[SumaumaPOS] Provider detectado: ${detectedProvider ?? "nenhum"}`
    );

    if (detectedProvider && detectedProvider !== expectedProvider(this.options.deviceType)) {
      throw new Error(
        `Terminal detectado como ${detectedProvider}, mas o app esta configurado para ${this.options.deviceType}.`
      );
    }

    const result = await SumaumaPosSdk.initialize({
      device: {
        type: this.options.deviceType
      },
      stone: {
        stoneCode:
          this.options.sdkMode === "SANDBOX"
            ? SANDBOX_STONE_CODE
            : this.options.stoneCode
      },
      mode: this.options.sdkMode,
      enableLogs: true
    });

    console.info("[SumaumaPOS] Resultado initialize:", result);

    if (!result.success) {
      throw new Error(result.error?.message ?? result.message);
    }

    const available = await SumaumaPosSdk.isAvailable();
    console.info(`[SumaumaPOS] SDK disponivel: ${available ? "sim" : "nao"}`);

    if (!available) {
      throw new Error("SDK Sumauma POS indisponivel neste terminal.");
    }

    this.initialized = true;
  }

  async pay(order: PaymentProviderOrder): Promise<PaymentResult> {
    await this.initialize();

    const response = await withTimeout(
      SumaumaPosSdk.pay({
        amount: Math.round(order.amount * 100),
        method: toSumaumaPaymentMethod(order.paymentMethod),
        installments: order.installments,
        orderId: order.orderId
      }),
      120000,
      "Tempo esgotado aguardando retorno da Stone."
    );

    console.info("[SumaumaPOS] Resultado pay:", response);

    const status = (() => {
      if (response.status === "SUCCESS") {
        return "APPROVED";
      }
      if (response.status === "CANCELLED") {
        return "CANCELED";
      }
      if (response.status === "FAILED") {
        return "DECLINED";
      }
      return "ERROR";
    })();

    const result: PaymentResult = {
      orderId: order.orderId,
      status,
      paymentMethod: order.paymentMethod,
      amount: order.amount,
      paidAt: new Date().toISOString(),
      message: response.message,
      provider: response.provider,
      raw: response
    };

    if (response.transactionId) {
      result.transactionId = response.transactionId;
    }

    if (response.authorizationCode) {
      result.authorizationCode = response.authorizationCode;
    }

    return result;
  }

  async reprint(): Promise<void> {
    await this.initialize();
    const response = await withTimeout(
      SumaumaPosSdk.reprint(),
      25000,
      "Tempo esgotado ao imprimir comprovante."
    );
    if (!response.success) {
      throw new Error(response.message);
    }
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function expectedProvider(deviceType: DeviceType): ProviderType {
  if (deviceType === "CIELO_LIO") {
    return "CIELO";
  }
  if (deviceType === "PAGSEGURO_SMART") {
    return "PAGSEGURO";
  }
  return "STONE";
}

function toSumaumaPaymentMethod(
  method: PaymentProviderOrder["paymentMethod"]
): SumaumaPaymentMethod {
  if (method === "PIX") {
    return "PIX";
  }
  if (method === "DEBIT") {
    return "DEBIT";
  }
  return "CREDIT";
}
