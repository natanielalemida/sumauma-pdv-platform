export type Product = {
  id: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string;
  category: string;
  available: boolean;
};

export type CartItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
};
