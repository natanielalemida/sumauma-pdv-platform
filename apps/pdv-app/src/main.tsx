import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  RotateCcw,
  ShoppingCart,
  Smartphone
} from "lucide-react";
import type {
  CartItem,
  PaymentMethod,
  PaymentOrder,
  Product
} from "@sumauma-pdv/shared-types";
import { addProduct, cartTotal, changeQuantity } from "./modules/cart/cart";
import { statusPresentation } from "./modules/payment-status/statusPresentation";
import { cancelOrder, createOrder, getOrder, listProducts } from "./services/api/client";
import "./styles.css";

const DEVICE_ID = "tablet-001";
const POS_DEVICE_ID = "pos-001";

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value);
}

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [installments, setInstallments] = useState(1);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = useMemo(() => cartTotal(items), [items]);
  const currentStatus = order ? statusPresentation[order.status] : null;

  useEffect(() => {
    void listProducts()
      .then(setProducts)
      .catch((currentError) => setError(currentError.message));
  }, []);

  useEffect(() => {
    if (!order || ["APPROVED", "DECLINED", "CANCELED", "ERROR", "EXPIRED"].includes(order.status)) {
      return;
    }

    const timer = setInterval(() => {
      void getOrder(order.id)
        .then(setOrder)
        .catch((currentError) => setError(currentError.message));
    }, 1500);

    return () => clearInterval(timer);
  }, [order]);

  async function submitOrder() {
    if (!items.length || loading) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const createdOrder = await createOrder({
        idempotencyKey: crypto.randomUUID(),
        deviceId: DEVICE_ID,
        posDeviceId: POS_DEVICE_ID,
        amount: Number(total.toFixed(2)),
        paymentMethod,
        installments,
        items
      });
      setOrder(createdOrder);
    } catch (currentError) {
      setError(currentError instanceof Error ? currentError.message : "Falha ao criar ordem.");
    } finally {
      setLoading(false);
    }
  }

  async function cancelCurrentOrder() {
    if (!order) {
      return;
    }
    setOrder(await cancelOrder(order.id));
  }

  function resetSale() {
    setItems([]);
    setOrder(null);
    setPaymentMethod("PIX");
    setInstallments(1);
    setError(null);
  }

  return (
    <main className="appShell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">Sumauma PDV</span>
            <h1>Venda assistida</h1>
          </div>
          <div className="deviceBadge">
            <Smartphone size={18} />
            <span>{DEVICE_ID}</span>
          </div>
        </header>

        <div className="productGrid">
          {products.map((product) => (
            <button
              className="productCard"
              key={product.id}
              onClick={() => setItems((current) => addProduct(current, product))}
            >
              <img src={product.imageUrl} alt="" />
              <div className="productBody">
                <span>{product.category}</span>
                <strong>{product.name}</strong>
                <small>{product.description}</small>
                <b>{formatMoney(product.price)}</b>
              </div>
            </button>
          ))}
        </div>
      </section>

      <aside className="checkoutPanel">
        <div className="panelHeader">
          <ShoppingCart size={22} />
          <h2>Carrinho</h2>
        </div>

        <div className="cartList">
          {items.length ? (
            items.map((item) => (
              <div className="cartItem" key={item.productId}>
                <div>
                  <strong>{item.name}</strong>
                  <span>{formatMoney(item.unitPrice)}</span>
                </div>
                <div className="quantityControl">
                  <button onClick={() => setItems((current) => changeQuantity(current, item.productId, -1))}>
                    <Minus size={16} />
                  </button>
                  <span>{item.quantity}</span>
                  <button onClick={() => setItems((current) => changeQuantity(current, item.productId, 1))}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="emptyCart">Selecione produtos para iniciar.</div>
          )}
        </div>

        <div className="paymentChoices">
          <button
            className={paymentMethod === "PIX" ? "active" : ""}
            onClick={() => {
              setPaymentMethod("PIX");
              setInstallments(1);
            }}
          >
            <QrCode size={18} />
            Pix
          </button>
          <button
            className={paymentMethod === "DEBIT" ? "active" : ""}
            onClick={() => {
              setPaymentMethod("DEBIT");
              setInstallments(1);
            }}
          >
            <Banknote size={18} />
            Debito
          </button>
          <button
            className={paymentMethod === "CREDIT" ? "active" : ""}
            onClick={() => setPaymentMethod("CREDIT")}
          >
            <CreditCard size={18} />
            Credito
          </button>
        </div>

        {paymentMethod === "CREDIT" ? (
          <label className="installments">
            Parcelas
            <select value={installments} onChange={(event) => setInstallments(Number(event.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((value) => (
                <option key={value} value={value}>
                  {value}x de {formatMoney(total / value || 0)}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="summary">
          <span>Total</span>
          <strong>{formatMoney(total)}</strong>
        </div>

        <button className="primaryAction" disabled={!items.length || loading} onClick={submitOrder}>
          <ReceiptText size={19} />
          {loading ? "Criando ordem" : "Finalizar venda"}
        </button>

        {order && currentStatus ? (
          <div className={`statusBox ${currentStatus.tone}`}>
            {currentStatus.tone === "success" ? <CheckCircle2 size={22} /> : <RotateCcw size={22} />}
            <div>
              <strong>{currentStatus.title}</strong>
              <span>{currentStatus.description}</span>
              <small>{order.id}</small>
            </div>
          </div>
        ) : null}

        {order && !["APPROVED", "DECLINED", "CANCELED", "ERROR", "EXPIRED"].includes(order.status) ? (
          <button className="secondaryAction" onClick={cancelCurrentOrder}>
            Cancelar ordem
          </button>
        ) : null}

        {order && ["APPROVED", "DECLINED", "CANCELED", "ERROR", "EXPIRED"].includes(order.status) ? (
          <button className="secondaryAction" onClick={resetSale}>
            Nova venda
          </button>
        ) : null}

        {error ? <div className="errorBox">{error}</div> : null}
      </aside>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
