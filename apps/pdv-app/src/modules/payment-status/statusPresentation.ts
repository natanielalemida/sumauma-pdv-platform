import type { OrderStatus } from "@sumauma-pdv/shared-types";

export const statusPresentation: Record<
  OrderStatus,
  { title: string; description: string; tone: "neutral" | "progress" | "success" | "danger" }
> = {
  CREATED: {
    title: "Ordem criada",
    description: "Preparando envio para a maquina.",
    tone: "neutral"
  },
  WAITING_POS: {
    title: "Aguardando maquina",
    description: "A venda esta pronta para uma POS disponivel.",
    tone: "progress"
  },
  SENT_TO_POS: {
    title: "Enviada para POS",
    description: "A maquininha assumiu esta venda.",
    tone: "progress"
  },
  PROCESSING_PAYMENT: {
    title: "Processando pagamento",
    description: "A transacao foi iniciada no terminal.",
    tone: "progress"
  },
  WAITING_CARD: {
    title: "Aguardando cartao",
    description: "Insira, aproxime ou passe o cartao.",
    tone: "progress"
  },
  WAITING_PIX: {
    title: "Aguardando Pix",
    description: "Leia o QR Code exibido na maquininha.",
    tone: "progress"
  },
  APPROVED: {
    title: "Pagamento aprovado",
    description: "Venda concluida com sucesso.",
    tone: "success"
  },
  DECLINED: {
    title: "Pagamento recusado",
    description: "Oriente o cliente a tentar outra forma de pagamento.",
    tone: "danger"
  },
  CANCELED: {
    title: "Pagamento cancelado",
    description: "A ordem foi cancelada.",
    tone: "danger"
  },
  ERROR: {
    title: "Erro na transacao",
    description: "Revise o terminal e tente novamente.",
    tone: "danger"
  },
  EXPIRED: {
    title: "Ordem expirada",
    description: "O tempo limite foi atingido.",
    tone: "danger"
  }
};
