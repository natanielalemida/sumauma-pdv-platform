# Sumauma PDV Platform

Base inicial para um sistema PDV integrado a maquinas POS usando `sumauma-pos` como camada oficial de comunicacao com SDKs de adquirentes.

## Partes

- `apps/pdv-app`: app principal do operador/cliente para montar carrinho, criar ordem e acompanhar pagamento.
- `apps/pos-machine-app`: app leve da maquininha, responsavel por buscar ordens, chamar `sumauma-pos` e enviar o resultado.
- `apps/backend`: API central, fonte da verdade de ordens, status, idempotencia, auditoria e expiracao.
- `packages/shared-types`: contratos compartilhados entre PDV, backend e POS.

## Comeco rapido

```bash
npm install
npm run dev:backend
npm run dev:pdv
```

O backend sobe por padrao em `http://localhost:3333`.

## Docker

Para subir front e back juntos:

```bash
npm run docker:demo
```

- PDV: `http://localhost:5173`
- Backend: `http://localhost:3333`
- Healthcheck: `http://localhost:3333/health`
- Produtos demo: `http://localhost:3333/products`

O container do PDV serve o build estatico via Nginx e encaminha `/api/*` para o backend dentro da rede do Compose.

Comandos uteis para a demo:

```bash
npm run docker:logs
npm run docker:down
```

Documentacao completa: [docs/architecture.md](docs/architecture.md).
