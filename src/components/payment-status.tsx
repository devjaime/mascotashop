"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle, Clock, XCircle } from "@phosphor-icons/react";
import { useCart } from "./cart-provider";

const content = {
  exitoso: { icon: CheckCircle, title: "¡Pago recibido!", text: "Gracias por tu compra. Revisa los detalles de entrega de tu pedido.", className: "success" },
  pendiente: { icon: Clock, title: "Tu pago está pendiente", text: "Mercado Pago está procesando la operación. Te avisará cuando cambie su estado.", className: "pending" },
  fallido: { icon: XCircle, title: "No pudimos completar el pago", text: "Puedes volver al carrito e intentarlo nuevamente o pedir ayuda por WhatsApp.", className: "failure" },
};

export function PaymentStatus({ status, fulfillmentMethod, fulfillmentInstructions }: { status: keyof typeof content; fulfillmentMethod: "delivery" | "pickup" | null; fulfillmentInstructions: string }) {
  const { clear } = useCart();
  const item = content[status];
  useEffect(() => { if (status === "exitoso") clear(); }, [status, clear]);
  return <main className="status-page"><div className={`status-card ${item.className}`}><item.icon weight="fill" /><span className="eyebrow">Estado del pago</span><h1>{item.title}</h1><p>{item.text}</p>{fulfillmentMethod === "pickup" ? <section><h2>Retiro en tienda</h2>{fulfillmentInstructions ? <p>{fulfillmentInstructions}</p> : null}<p>Coordina y confirma un horario con la tienda antes de ir. El retiro no tiene costo de envío.</p></section> : fulfillmentMethod === "delivery" ? <p>Entrega: despacho a la dirección indicada.</p> : null}<Link href="/">Volver a la tienda</Link></div></main>;
}
