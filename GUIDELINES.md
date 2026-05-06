# Guidelines de Operacao

Guia rapido para subir e demonstrar o sistema PDV com backend, frontend e app POS.

## Requisitos

- Docker Desktop rodando.
- Node.js 20+ para usar os scripts do monorepo.
- Maquininha Android conectada via ADB apenas quando for testar o app POS.

## Subir Frontend e Backend Juntos

Use o comando principal de demo:

```bash
npm run docker:demo
```

Servicos expostos:

- PDV web: `http://localhost:5173`
- Backend: `http://localhost:3333`
- Healthcheck: `http://localhost:3333/health`
- Produtos demo: `http://localhost:3333/products`

O frontend roda em Nginx e faz proxy de `/api/*` para o backend dentro da rede Docker.

## Logs e Parada

Ver logs dos containers:

```bash
npm run docker:logs
```

Parar a stack:

```bash
npm run docker:down
```

Se algum container antigo conflitar com nome, remova somente os containers desta stack:

```bash
docker rm -f sumauma-pdv-backend sumauma-pdv-front
```

Depois suba novamente com `npm run docker:demo`.

## Desenvolvimento Local sem Docker

Instale as dependencias:

```bash
npm install
```

Suba o backend:

```bash
npm run dev:backend
```

Suba o PDV web:

```bash
npm run dev:pdv
```

## Validacao Antes da Demo

Execute:

```bash
npm run typecheck
npm run build
```

Depois valide no navegador:

- `http://localhost:5173` deve abrir o PDV.
- `http://localhost:3333/health` deve retornar `{ "ok": true }`.
- `http://localhost:3333/products` deve retornar o catalogo demo populado.

## Fluxo de Demo

1. Abra `http://localhost:5173`.
2. Adicione produtos ao carrinho.
3. Escolha Pix, debito ou credito.
4. Clique em `Finalizar venda`.
5. O backend cria a ordem como `WAITING_POS`.
6. O app POS consulta o backend, assume a ordem e chama `sumauma-pos`.
7. A maquininha processa o pagamento.
8. O backend recebe o resultado e o PDV atualiza o status por polling.

## App POS na Maquininha

O app POS deve falar com o backend, nunca diretamente com o PDV web.

Quando estiver testando via USB/ADB com backend local, aplique o reverse:

```bash
adb -s 4AF906S8M reverse tcp:3333 tcp:3333
```

Se a maquininha estiver fora do USB, use a URL publica configurada no app POS ou tunnel ativo.

## Observacoes Importantes

- O backend e a fonte da verdade das ordens.
- Toda venda usa `idempotencyKey`.
- O backend expira ordens pelo `ORDER_TTL_MS`.
- O app POS e o unico lugar que usa `sumauma-pos`.
- O catalogo demo fica em `apps/backend/src/modules/products/products.service.ts`.
