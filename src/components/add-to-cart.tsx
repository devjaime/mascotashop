"use client";

import { useEffect, useState } from "react";
import { Check, ShoppingBag } from "@phosphor-icons/react";
import type { Product } from "@/data/products";
import { useCart } from "./cart-provider";

export function AddToCart({ product, disabled = false }: { product: Product; disabled?: boolean }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1400);
    return () => clearTimeout(timer);
  }, [added]);
  return <button className={`add-button${added ? " is-added" : ""}`} disabled={disabled} onClick={() => { addItem(product); setAdded(true); }}>
    {added ? <Check weight="bold" /> : <ShoppingBag weight="bold" />} <span aria-live="polite">{disabled ? "Agotado" : added ? "Agregado" : "Agregar"}</span>
  </button>;
}
