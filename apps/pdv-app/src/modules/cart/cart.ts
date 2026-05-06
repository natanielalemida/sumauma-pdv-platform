import type { CartItem, Product } from "@sumauma-pdv/shared-types";

export function addProduct(items: CartItem[], product: Product): CartItem[] {
  const existing = items.find((item) => item.productId === product.id);
  if (!existing) {
    return [
      ...items,
      {
        productId: product.id,
        name: product.name,
        quantity: 1,
        unitPrice: product.price
      }
    ];
  }

  return items.map((item) =>
    item.productId === product.id
      ? { ...item, quantity: item.quantity + 1 }
      : item
  );
}

export function changeQuantity(
  items: CartItem[],
  productId: string,
  delta: number
): CartItem[] {
  return items
    .map((item) =>
      item.productId === productId
        ? { ...item, quantity: item.quantity + delta }
        : item
    )
    .filter((item) => item.quantity > 0);
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);
}
