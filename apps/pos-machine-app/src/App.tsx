import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View
} from "react-native";
import type { PaymentOrder } from "@sumauma-pdv/shared-types";
import SumaumaPosSdk from "@sumauma-pos/react-native";
import { posConfig } from "./config/env";
import { OrderListener } from "./modules/order-listener/OrderListener";
import { PaymentProcessor } from "./modules/payment-processor/PaymentProcessor";
import { PosApiClient } from "./services/api/PosApiClient";
import { SumaumaPosProvider } from "./services/sumauma-pos/SumaumaPosProvider";

type ScreenMode = "IDLE" | "WAITING_CARD" | "PROCESSING" | "PRINTING" | "SUCCESS" | "ERROR";

export default function App() {
  const idleMessage = "Nenhuma ordem pendente.";
  const [status, setStatus] = useState("Inicializando POS.");
  const [lastOrder, setLastOrder] = useState<PaymentOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [diagnosticRunning, setDiagnosticRunning] = useState(false);
  const [screenMode, setScreenMode] = useState<ScreenMode>("IDLE");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const authorizationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const displayMessage = diagnostic ?? status;

  function clearResetTimer() {
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
  }

  function clearAuthorizationTimer() {
    if (authorizationTimer.current) {
      clearTimeout(authorizationTimer.current);
      authorizationTimer.current = null;
    }
  }

  function scheduleIdleReset() {
    clearResetTimer();
    resetTimer.current = setTimeout(() => {
      setStatus(idleMessage);
      setDiagnostic(null);
      setError(null);
      setLastOrder(null);
      setScreenMode("IDLE");
      resetTimer.current = null;
    }, 4500);
  }

  function updateStatus(message: string) {
    clearResetTimer();
    setStatus(message);
    setScreenMode(getScreenModeFromMessage(message));
    if (
      message.includes("Comprovante impresso") ||
      message.includes("Pagamento aprovado. Falha")
    ) {
      scheduleIdleReset();
    }
  }

  const showContactlessPrompt = screenMode === "WAITING_CARD";
  const showProcessingPrompt = screenMode === "PROCESSING";
  const showSuccessPrompt = screenMode === "SUCCESS";
  const showReceiptPrompt = screenMode === "PRINTING";
  const showErrorPrompt = screenMode === "ERROR";
  const showNeutralStatus =
    !showContactlessPrompt &&
    !showProcessingPrompt &&
    !showSuccessPrompt &&
    !showReceiptPrompt &&
    !showErrorPrompt;

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true
        })
      ])
    );
    const progressAnimation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true
      })
    );

    pulseAnimation.start();
    progressAnimation.start();

    return () => {
      pulseAnimation.stop();
      progressAnimation.stop();
    };
  }, [progress, pulse]);

  const pulseStyle = {
    opacity: pulse.interpolate({
      inputRange: [0, 1],
      outputRange: [0.32, 0.9]
    }),
    transform: [
      {
        scale: pulse.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.18]
        })
      }
    ]
  };

  const progressStyle = {
    transform: [
      {
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [-130, 130]
        })
      }
    ]
  };

  const listener = useMemo(() => {
    const api = new PosApiClient(posConfig.apiBaseUrl, posConfig.posDeviceId);
    const provider = new SumaumaPosProvider({
      deviceType: posConfig.deviceType,
      sdkMode: posConfig.sdkMode,
      stoneCode: posConfig.stoneCode
    });
    const processor = new PaymentProcessor(api, provider, updateStatus);

    return new OrderListener(api, processor, posConfig.pollingIntervalMs, {
      onStatus: updateStatus,
      onOrder: setLastOrder,
      onError: (currentError) => {
        setError(currentError.message);
        updateStatus("Erro ao consultar ou processar ordem.");
      }
    });
  }, []);

  useEffect(() => {
    listener.start();
    return () => listener.stop();
  }, [listener]);

  async function runDiagnostic(action: () => Promise<string>) {
    if (diagnosticRunning) {
      return;
    }

    try {
      setDiagnosticRunning(true);
      listener.stop();
      await waitForListenerIdle(listener);
      setError(null);
      setDiagnostic("Executando diagnostico.");
      setScreenMode("PROCESSING");
      const message = await action();
      setDiagnostic(message === idleMessage ? null : message);
      setScreenMode(message === idleMessage ? "IDLE" : getScreenModeFromMessage(message));
    } catch (currentError) {
      const message =
        currentError instanceof Error
          ? currentError.message
          : "Erro desconhecido no diagnostico.";
      setDiagnostic(message);
      setScreenMode("ERROR");
    } finally {
      setDiagnosticRunning(false);
      listener.start();
    }
  }

  async function detectTerminal() {
    await runDiagnostic(async () => {
      const provider = await SumaumaPosSdk.detectProvider();
      return provider
        ? `Provider detectado: ${provider}.`
        : "Nenhum provider conhecido detectado.";
    });
  }

  async function initStone() {
    await runDiagnostic(async () => {
      const result = await SumaumaPosSdk.initialize({
        device: {
          type: "STONE_SMART"
        },
        stone: {
          stoneCode: posConfig.stoneCode
        },
        mode: "PRODUCTION",
        enableLogs: true
      });

      return result.success
        ? result.message
        : result.error?.message ?? "Falha ao inicializar Stone.";
    });
  }

  async function testPayment() {
    await runDiagnostic(async () => {
      const initResult = await SumaumaPosSdk.initialize({
        device: {
          type: "STONE_SMART"
        },
        stone: {
          stoneCode: posConfig.stoneCode
        },
        mode: "PRODUCTION",
        enableLogs: true
      });

      if (!initResult.success) {
        return initResult.error?.message ?? "Falha ao inicializar Stone.";
      }

      clearResetTimer();
      setDiagnostic("Aproxime o celular ou cartao.");
      setScreenMode("WAITING_CARD");
      clearAuthorizationTimer();
      authorizationTimer.current = setTimeout(() => {
        setDiagnostic("Leitura enviada. Aguardando autorizacao da Stone.");
        setScreenMode("PROCESSING");
      }, 8000);

      let result;
      try {
        result = await withTimeout(
          SumaumaPosSdk.pay({
            amount: 500,
            method: "CREDIT",
            installments: 1,
            orderId: `pedido-teste-${Date.now()}`
          }),
          120000,
          "Tempo esgotado aguardando retorno da Stone."
        );
      } finally {
        clearAuthorizationTimer();
      }

      console.info("[SumaumaPOS] Resultado teste:", result);

      if (result.status === "SUCCESS") {
        setDiagnostic("Imprimindo comprovante.");
        setScreenMode("PRINTING");
        try {
          const printResult = await withTimeout(
            SumaumaPosSdk.reprint(),
            25000,
            "Tempo esgotado ao imprimir comprovante."
          );
          const printMessage = printResult.success
            ? "Comprovante impresso."
            : printResult.message || "Pagamento aprovado. Falha ao imprimir.";
          setDiagnostic(printMessage);
          setScreenMode(printResult.success ? "SUCCESS" : "ERROR");
        } catch (printError) {
          const printMessage =
            printError instanceof Error
              ? `Pagamento aprovado. ${printError.message}`
              : "Pagamento aprovado. Falha ao imprimir comprovante.";
          setDiagnostic(printMessage);
          setScreenMode("ERROR");
        }

        await delay(4500);
        setError(null);
        setLastOrder(null);
        setScreenMode("IDLE");
        return idleMessage;
      }

      if (result.status === "CANCELLED") {
        return formatPaymentFailure("Pagamento cancelado", result.message);
      }

      if (result.status === "FAILED") {
        return formatPaymentFailure("Pagamento recusado", result.message);
      }

      return formatPaymentFailure("Erro na transacao", result.message);
    });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>Sumauma POS</Text>
        <Text style={styles.title}>Terminal {posConfig.posDeviceId}</Text>
        {showContactlessPrompt ? (
          <View style={styles.contactlessPanel}>
            <View style={styles.nfcWrap}>
              <Animated.View style={[styles.nfcHalo, pulseStyle]} />
              <View style={styles.nfcMark}>
                <Text style={styles.nfcText}>NFC</Text>
              </View>
            </View>
            <Text style={styles.contactlessTitle}>
              Aproxime o celular ou cartao
            </Text>
            <Text style={styles.contactlessSubtitle}>
              Use a parte superior da maquininha para pagar por aproximacao.
              Depois do bip, aguarde o retorno da Stone.
            </Text>
            <Text style={styles.contactlessAmount}>
              {lastOrder ? `R$ ${lastOrder.amount.toFixed(2)}` : "R$ 5,00"}
            </Text>
            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressBar, progressStyle]} />
            </View>
            <Text style={styles.waitingHint}>
              Aguardando leitura na maquininha
            </Text>
          </View>
        ) : null}
        {showProcessingPrompt ? (
          <View style={styles.processingPanel}>
            <View style={styles.loadingRing}>
              <Text style={styles.loadingDots}>...</Text>
            </View>
            <Text style={styles.processingTitle}>Processando pagamento</Text>
            <Text style={styles.processingSubtitle}>
              Nao retire o cartao ou celular ainda.
            </Text>
          </View>
        ) : null}
        {showSuccessPrompt ? (
          <View style={styles.successPanel}>
            <Text style={styles.resultIcon}>OK</Text>
            <Text style={styles.successTitle}>Comprovante impresso</Text>
            <Text style={styles.resultSubtitle}>Voltando para o inicio.</Text>
          </View>
        ) : null}
        {showReceiptPrompt ? (
          <View style={styles.processingPanel}>
            <View style={styles.loadingRing}>
              <Text style={styles.loadingDots}>...</Text>
            </View>
            <Text style={styles.processingTitle}>Imprimindo comprovante</Text>
            <Text style={styles.processingSubtitle}>
              Aguarde a impressao finalizar.
            </Text>
          </View>
        ) : null}
        {showErrorPrompt ? (
          <View style={styles.errorPanel}>
            <Text style={styles.resultIcon}>!</Text>
            <Text style={styles.errorTitle}>Pagamento nao concluido</Text>
            <Text style={styles.resultSubtitle}>{displayMessage}</Text>
          </View>
        ) : null}
        {showNeutralStatus ? (
          <View style={styles.idlePanel}>
            <Animated.View style={[styles.idleLight, pulseStyle]} />
            <Text style={styles.idleTitle}>Pronta para vender</Text>
            <Text style={styles.idleText}>{status}</Text>
          </View>
        ) : null}
        <View style={styles.panel}>
          <Text style={styles.label}>Status</Text>
          <Text style={styles.value}>{displayMessage}</Text>
        </View>
        {lastOrder ? (
          <View style={styles.panel}>
            <Text style={styles.label}>Ultima ordem</Text>
            <Text style={styles.value}>{lastOrder.id}</Text>
            <Text style={styles.muted}>R$ {lastOrder.amount.toFixed(2)}</Text>
            <Text style={styles.muted}>{lastOrder.paymentMethod}</Text>
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {diagnostic ? (
          <View style={styles.panel}>
            <Text style={styles.label}>Diagnostico SDK</Text>
            <Text style={styles.value}>{diagnostic}</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Pressable style={styles.button} onPress={detectTerminal}>
            <Text style={styles.buttonText}>Detectar</Text>
          </Pressable>
          <Pressable style={styles.button} onPress={initStone}>
            <Text style={styles.buttonText}>Iniciar Stone</Text>
          </Pressable>
          <Pressable style={styles.button} onPress={testPayment}>
            <Text style={styles.buttonText}>
              {diagnosticRunning ? "Rodando" : "Teste R$ 5"}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#071013"
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    gap: 14
  },
  eyebrow: {
    color: "#6ee7b7",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  title: {
    color: "#ffffff",
    fontSize: 26,
    fontWeight: "800"
  },
  contactlessPanel: {
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#f8fafc",
    borderWidth: 2,
    borderColor: "#6ee7b7",
    padding: 22,
    gap: 10
  },
  nfcWrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 120,
    height: 120
  },
  nfcHalo: {
    position: "absolute",
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#99f6e4"
  },
  nfcMark: {
    alignItems: "center",
    justifyContent: "center",
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#0f766e"
  },
  nfcText: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900"
  },
  contactlessTitle: {
    color: "#071013",
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center"
  },
  contactlessSubtitle: {
    color: "#334155",
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center"
  },
  contactlessAmount: {
    color: "#0f766e",
    fontSize: 32,
    fontWeight: "900"
  },
  progressTrack: {
    width: "86%",
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ccfbf1",
    overflow: "hidden",
    marginTop: 6
  },
  progressBar: {
    width: 105,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0f766e"
  },
  waitingHint: {
    color: "#0f766e",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  processingPanel: {
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#0f172a",
    borderWidth: 2,
    borderColor: "#38bdf8",
    padding: 22,
    gap: 10
  },
  loadingRing: {
    alignItems: "center",
    justifyContent: "center",
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: "#38bdf8"
  },
  loadingDots: {
    color: "#e0f2fe",
    fontSize: 28,
    fontWeight: "900"
  },
  processingTitle: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center"
  },
  processingSubtitle: {
    color: "#bae6fd",
    fontSize: 15,
    textAlign: "center"
  },
  successPanel: {
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#ecfdf5",
    borderWidth: 2,
    borderColor: "#22c55e",
    padding: 22,
    gap: 8
  },
  errorPanel: {
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 2,
    borderColor: "#ef4444",
    padding: 22,
    gap: 8
  },
  resultIcon: {
    color: "#071013",
    fontSize: 36,
    fontWeight: "900"
  },
  successTitle: {
    color: "#166534",
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center"
  },
  errorTitle: {
    color: "#991b1b",
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center"
  },
  resultSubtitle: {
    color: "#334155",
    fontSize: 15,
    textAlign: "center"
  },
  idlePanel: {
    borderRadius: 8,
    backgroundColor: "#0b1f22",
    borderWidth: 1,
    borderColor: "#164e63",
    padding: 18,
    gap: 8
  },
  idleLight: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#22c55e"
  },
  idleTitle: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "900"
  },
  idleText: {
    color: "#a7f3d0",
    fontSize: 14
  },
  panel: {
    borderRadius: 8,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1f2937",
    padding: 16
  },
  label: {
    color: "#9ca3af",
    fontSize: 12,
    marginBottom: 8,
    textTransform: "uppercase"
  },
  value: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700"
  },
  muted: {
    color: "#d1d5db",
    marginTop: 4
  },
  error: {
    color: "#fecaca",
    fontSize: 14
  },
  actions: {
    flexDirection: "row",
    gap: 8
  },
  button: {
    flex: 1,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#0f766e",
    paddingHorizontal: 10,
    paddingVertical: 12
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800"
  }
});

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getScreenModeFromMessage(message: string): ScreenMode {
  const text = message.toLowerCase();

  if (text.includes("aproxime") || text.includes("aguardando leitura")) {
    return "WAITING_CARD";
  }
  if (
    text.includes("processando") ||
    text.includes("autorizacao") ||
    text.includes("leitura enviada")
  ) {
    return "PROCESSING";
  }
  if (text.includes("imprimindo comprovante")) {
    return "PRINTING";
  }
  if (text.includes("comprovante impresso")) {
    return "SUCCESS";
  }
  if (
    text.includes("recusado") ||
    text.includes("cancelado") ||
    text.includes("falha") ||
    text.includes("erro") ||
    text.includes("connectivity") ||
    text.includes("timeout") ||
    text.includes("tempo esgotado")
  ) {
    return "ERROR";
  }

  return "IDLE";
}

function formatPaymentFailure(title: string, message?: string | null): string {
  return message ? `${title}: ${message}.` : `${title}.`;
}

async function waitForListenerIdle(listener: OrderListener): Promise<void> {
  const startedAt = Date.now();

  while (listener.isBusy()) {
    if (Date.now() - startedAt > 125000) {
      throw new Error("A POS ainda esta finalizando uma ordem anterior.");
    }

    await delay(300);
  }
}
