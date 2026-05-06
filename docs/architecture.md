# Arquitetura Tecnica - Sumauma PDV Platform

## Visao Geral

O sistema e dividido em tres aplicacoes com responsabilidades claras:

- PDV: interface de venda em tablet, totem ou celular. O PDV cria ordens e acompanha status pelo backend.
- Backend: fonte da verdade de ordens, status, idempotencia, auditoria, expiração e resultado dos pagamentos.
- App POS: roda na maquininha, consulta ordens pendentes, chama `sumauma-pos` e registra o resultado.

Regra central: o PDV nunca fala direto com a maquininha. A maquininha nunca recebe comandos diretos do PDV. Tudo passa pelo backend.

## Estrutura

```text
apps/
  backend/
    src/modules/orders
    src/modules/payments
    src/modules/products
    src/shared
  pdv-app/
    src/modules/products
    src/modules/cart
    src/modules/checkout
    src/modules/payment-status
    src/services/api
  pos-machine-app/
    src/modules/order-listener
    src/modules/payment-processor
    src/services/api
    src/services/sumauma-pos
packages/
  shared-types/
    src/order.ts
    src/payment.ts
    src/product.ts
    src/status.ts
```

## Fluxo Completo

```text
Cliente escolhe produtos no PDV
  -> PDV cria ordem no backend com idempotencyKey
  -> Backend salva como WAITING_POS
  -> App POS consulta /pos/orders/pending
  -> App POS faz claim em /orders/:id/claim
  -> Backend muda para SENT_TO_POS
  -> App POS muda para PROCESSING_PAYMENT
  -> App POS muda para WAITING_CARD ou WAITING_PIX
  -> App POS chama sumauma-pos.pay(...)
  -> sumauma-pos executa Pix, debito ou credito
  -> App POS envia resultado para /payments/:orderId/result
  -> Backend salva resultado e status final
  -> PDV consulta /orders/:id e mostra o status ao usuario
```

## Estados Da Ordem

- `CREATED`: ordem criada, ainda nao disponibilizada.
- `WAITING_POS`: ordem pronta e aguardando maquininha.
- `SENT_TO_POS`: maquininha assumiu a ordem.
- `PROCESSING_PAYMENT`: fluxo de pagamento iniciado.
- `WAITING_CARD`: aguardando insercao, aproximacao ou passagem do cartao.
- `WAITING_PIX`: aguardando pagamento Pix.
- `APPROVED`: pagamento aprovado.
- `DECLINED`: pagamento recusado.
- `CANCELED`: ordem cancelada.
- `ERROR`: erro tecnico ou erro de processamento.
- `EXPIRED`: timeout atingido.

## Endpoints

### `POST /orders`

Cria ordem de compra. Usa `idempotencyKey` para evitar duplicidade.

```json
{
  "idempotencyKey": "uuid",
  "deviceId": "tablet-001",
  "posDeviceId": "pos-001",
  "amount": 100.5,
  "paymentMethod": "PIX",
  "installments": 1,
  "items": [
    {
      "productId": "prod-001",
      "name": "Produto exemplo",
      "quantity": 2,
      "unitPrice": 50.25
    }
  ]
}
```

### `GET /orders/:id`

Consulta ordem e historico de status.

### `GET /pos/orders/pending?posDeviceId=pos-001`

Lista ordens `WAITING_POS` elegiveis para a maquininha.

### `POST /orders/:id/claim`

Maquininha assume a ordem.

```json
{
  "posDeviceId": "pos-001"
}
```

### `POST /orders/:id/status`

Atualiza status intermediario.

```json
{
  "status": "WAITING_CARD",
  "actor": "POS",
  "message": "Aguardando cartao na maquina."
}
```

### `POST /payments/:orderId/result`

Registra resultado final.

```json
{
  "orderId": "order-001",
  "status": "APPROVED",
  "transactionId": "tx-123",
  "nsu": "123456",
  "authorizationCode": "ABC123",
  "paymentMethod": "PIX",
  "amount": 100.5,
  "paidAt": "2026-05-06T00:31:00Z",
  "message": "Pagamento aprovado"
}
```

### `POST /orders/:id/cancel`

Cancela ordem que ainda nao esta em status final.

### `POST /orders/:id/reprint`

Endpoint preparado para reimpressao. A execucao real deve acontecer no app POS via `SumaumaPosSdk.reprint()` quando suportado pela lib e pelo provider.

## Uso Da `sumauma-pos`

A lib aparece apenas em `apps/pos-machine-app/src/services/sumauma-pos/SumaumaPosProvider.ts`.

Contrato usado:

```ts
await SumaumaPosSdk.initialize({
  device: { type: "STONE_SMART" },
  stone: { stoneCode: SANDBOX_STONE_CODE },
  mode: "SANDBOX",
  enableLogs: true
});

const result = await SumaumaPosSdk.pay({
  amount: Math.round(order.amount * 100),
  method: "CREDIT",
  installments: 2,
  orderId: order.id
});
```

A camada `PaymentProvider` converte:

- `PIX` -> `PIX`
- `DEBIT` -> `DEBIT`
- `CREDIT` -> `CREDIT`
- valor em reais do backend -> centavos para a SDK
- status `SUCCESS`, `FAILED`, `CANCELLED`, `PENDING` -> status da ordem

## Idempotencia

O backend indexa `idempotencyKey`. Se o PDV repetir o mesmo `POST /orders` por retry de rede, a mesma ordem e retornada, sem criar uma segunda cobranca.

Para resultado de pagamento, o backend tambem trata replay quando o mesmo `transactionId` ja esta salvo.

## Timeout E Expiracao

Cada ordem recebe `expiresAt`. No primeiro acesso posterior ao vencimento, caso ainda nao esteja em status final, o backend muda para `EXPIRED` e registra no historico.

Configuracao:

```bash
ORDER_TTL_MS=300000
```

## Auditoria

O backend grava logs JSON em eventos importantes:

- `order_created`
- `order_claimed`
- `order_status_updated`
- `payment_result_registered`
- `order_idempotent_replay`
- `payment_result_idempotent_replay`

Em producao, esses logs devem ser enviados para um coletor centralizado.

## Como Testar Localmente

1. Instale dependencias:

```bash
npm install
```

2. Suba o backend:

```bash
npm run dev:backend
```

3. Suba o PDV:

```bash
npm run dev:pdv
```

4. Abra `http://localhost:5173`, adicione produtos e finalize uma venda.

5. Em ambiente de maquininha/React Native, rode o `pos-machine-app`. Ele consulta o backend, faz claim da ordem e chama `sumauma-pos`.

## Como Subir Com Docker

O Compose atual sobe apenas backend e PDV web:

```bash
docker compose up --build
```

Servicos:

- Backend: `http://localhost:3333`
- PDV: `http://localhost:5173`

O Nginx do PDV encaminha chamadas `/api/*` para `http://backend:3333` dentro da rede Docker. O app da maquininha fica fora do Compose porque depende do runtime React Native/Android e da lib local `sumauma-pos` instalada na maquina de desenvolvimento ou no ambiente da POS.

Para simular sem maquininha, use os endpoints manualmente:

```bash
curl -X GET "http://localhost:3333/pos/orders/pending?posDeviceId=pos-001"
curl -X POST "http://localhost:3333/orders/ORDER_ID/claim" -H "Content-Type: application/json" -d "{\"posDeviceId\":\"pos-001\"}"
curl -X POST "http://localhost:3333/payments/ORDER_ID/result" -H "Content-Type: application/json" -d "{\"orderId\":\"ORDER_ID\",\"status\":\"APPROVED\",\"paymentMethod\":\"PIX\",\"amount\":100.5,\"paidAt\":\"2026-05-06T00:31:00Z\",\"message\":\"Pagamento aprovado\"}"
```

## Seguranca

- Autenticar PDVs e POS por credenciais de dispositivo.
- Assinar requests sensiveis com token curto ou mTLS quando possivel.
- Validar se `posDeviceId` pode processar a loja da ordem.
- Nunca expor credenciais de adquirente no PDV.
- Registrar IP, deviceId, actor e correlationId nos logs.
- Aplicar rate limit em criacao de ordens e status.

## Escalabilidade

- Trocar o repositorio em memoria por banco transacional.
- Usar lock atomico no `claim` para evitar duas POS processando a mesma ordem.
- Publicar atualizacoes por WebSocket/SSE para substituir polling do PDV.
- Distribuir ordens por `storeId`, `posDeviceId` e capacidade da POS.
- Enviar auditoria para fila/event stream.
- Separar comandos de reimpressao em uma fila de tarefas para a POS.
