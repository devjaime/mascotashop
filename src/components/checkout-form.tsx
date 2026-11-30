"use client";

import { useState } from "react";
import Link from "next/link";
import { LockKey, Truck } from "@phosphor-icons/react";
import { formatPrice } from "@/lib/format";
import type { StoreSettings } from "@/lib/store-settings";
import { useCart } from "./cart-provider";
import { getWhatsAppHref } from "@/lib/contact-phone";
import { PaymentMethodChoices, type PaymentMethod } from "./payment-method-choices";
import { getFulfillmentShippingCost, isMercadoPagoAvailableForFulfillment, type FulfillmentMethod } from "@/lib/order-fulfillment";

const regions = ["Arica y Parinacota","Tarapacá","Antofagasta","Atacama","Coquimbo","Valparaíso","Metropolitana","O’Higgins","Maule","Ñuble","Biobío","La Araucanía","Los Ríos","Los Lagos","Aysén","Magallanes"];

export function CheckoutForm({ settings }: { settings: StoreSettings }) {
  const { items, total, clear } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mercadopago");
  const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod>("delivery");
  const [transferOrder, setTransferOrder] = useState<{ number: number; subtotal: number; shipping: number | null; total: number | null; shippingMode: "coordinate" | "flat_rate" | "pickup"; fulfillmentMethod: FulfillmentMethod; fulfillmentInstructions: string | null; instructions: { bank_name: string; account_type: string; account_number: string; rut: string; email: string; account_holder: string; shipping_instructions: string } } | null>(null);
  const freight = getFulfillmentShippingCost(settings, fulfillmentMethod, total);
  const mercadoPagoAvailable = isMercadoPagoAvailableForFulfillment(fulfillmentMethod, settings.shipping_mode);
  const whatsappHref = getWhatsAppHref(settings.whatsapp);
  async function submit(formData: FormData) {
    setLoading(true); setError("");
    const customer = Object.fromEntries(formData.entries());
    try {
      const response = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentMethod, fulfillmentMethod, customer, items: items.map(({ productId, quantity }) => ({ productId, quantity })) }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "No pudimos iniciar el pago"); return; }
      if (paymentMethod === "bank_transfer") {
        setTransferOrder({ ...data.order, instructions: data.instructions });
        clear();
        return;
      }
      if (!data.checkoutUrl) { setError("Mercado Pago no devolvió una URL de pago."); return; }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("No pudimos iniciar el pago. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }
  if (transferOrder) return <section className="checkout-card transfer-confirmation"><span className="eyebrow">Pedido recibido</span><h1>Pedido #{transferOrder.number}</h1><p>Tu pedido quedó pendiente de pago. {transferOrder.fulfillmentMethod === "pickup" ? "Lo prepararemos para retiro cuando el equipo confirme la transferencia." : "Lo prepararemos para despacho cuando el equipo confirme la transferencia."}</p><h2>Datos para transferir</h2><dl>
    <dt>Banco</dt><dd>{transferOrder.instructions.bank_name}</dd><dt>Tipo de cuenta</dt><dd>{transferOrder.instructions.account_type}</dd><dt>Número de cuenta</dt><dd>{transferOrder.instructions.account_number}</dd><dt>RUT</dt><dd>{transferOrder.instructions.rut}</dd>{transferOrder.instructions.account_holder ? <><dt>Titular</dt><dd>{transferOrder.instructions.account_holder}</dd></> : null}<dt>Correo</dt><dd>{transferOrder.instructions.email}</dd>
  </dl>{transferOrder.fulfillmentMethod === "pickup" ? <><p><strong>Total a transferir: {formatPrice(transferOrder.subtotal)}</strong>. El retiro no tiene costo de envío.</p><p>{transferOrder.instructions.shipping_instructions}</p>{transferOrder.fulfillmentInstructions ? <p><strong>Lugar e instrucciones de retiro:</strong> {transferOrder.fulfillmentInstructions}</p> : null}<p>Coordina y confirma un horario con la tienda antes de ir.</p>{whatsappHref ? <a className="whatsapp-button" href={whatsappHref} target="_blank" rel="noreferrer">Coordinar horario de retiro por WhatsApp</a> : null}</> : transferOrder.shippingMode === "coordinate" ? <><p><strong>Subtotal de productos: {formatPrice(transferOrder.subtotal)}</strong></p><p>Despacho por coordinar. No transfieras todavía; espera la confirmación del total de la tienda.</p><p>{transferOrder.instructions.shipping_instructions}</p>{whatsappHref ? <a className="whatsapp-button" href={whatsappHref} target="_blank" rel="noreferrer">Coordinar despacho por WhatsApp</a> : null}</> : <><p><strong>Total a transferir: {formatPrice(transferOrder.total!)}</strong></p><p>Incluye productos ({formatPrice(transferOrder.subtotal)}) y despacho ({formatPrice(transferOrder.shipping!)}).</p></>}</section>;
  if (!items.length) return <div className="checkout-empty"><h1>Tu carrito está vacío</h1><Link href="/#catalogo">Volver a productos</Link></div>;
  return <form action={submit} className="checkout-grid">
    <section className="checkout-card"><span className="eyebrow">Entrega del pedido</span><h1>Completa tu compra</h1>
      <fieldset className="fulfillment-choice"><legend>¿Cómo quieres recibir tu pedido?</legend><label><input type="radio" name="fulfillment-choice" value="delivery" checked={fulfillmentMethod === "delivery"} onChange={() => setFulfillmentMethod("delivery")} /> Despacho</label>{settings.pickup_enabled ? <label><input type="radio" name="fulfillment-choice" value="pickup" checked={fulfillmentMethod === "pickup"} onChange={() => setFulfillmentMethod("pickup")} /> Retiro en tienda</label> : null}</fieldset>
      {fulfillmentMethod === "pickup" ? <div className="fulfillment-notice"><strong>Retiro sin costo de envío</strong><p>{settings.pickup_instructions || "La tienda confirmará el lugar del retiro."}</p><p>Coordina y confirma un horario con la tienda antes de ir.</p></div> : null}
      <div className="checkout-fields">
      <label>Nombre completo<input name="name" required minLength={3} /></label><label>Correo<input name="email" type="email" required /></label>
      <label>Teléfono<input name="phone" inputMode="tel" required /></label>{fulfillmentMethod === "delivery" ? <><label>Región<select name="region" required defaultValue=""><option value="" disabled>Selecciona</option>{regions.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>Comuna<input name="commune" required /></label><label>Dirección<input name="address" required /></label></> : null}
      <label className="full-field">Indicaciones<textarea name="notes" rows={3} maxLength={500} /></label>
    </div>{fulfillmentMethod === "delivery" ? <div className="shipping-choice"><Truck weight="fill"/><div><strong>{settings.shipping_notice}</strong><small>{freight === null ? "El despacho y su valor se coordinan antes del pago" : freight ? `Tarifa: ${formatPrice(freight)}` : "Envío gratis"}</small></div></div> : null}</section>
    <aside className="order-summary">
      <h2>Resumen</h2>
      {items.map((item) => (
        <div className="summary-item" key={item.productId}>
          <span>{item.quantity}× {item.name}</span>
          <strong>{formatPrice(item.price * item.quantity)}</strong>
        </div>
      ))}
      <div className="summary-line"><span>Productos</span><strong>{formatPrice(total)}</strong></div>
      <div className="summary-line">
        <span>Envío</span>
        <strong>{fulfillmentMethod === "pickup" ? "Sin costo" : freight === null ? "Por coordinar" : formatPrice(freight)}</strong>
      </div>
      {paymentMethod === "bank_transfer" && fulfillmentMethod === "delivery" && freight === null ? (
        <div className="summary-total"><span>Subtotal de productos</span><strong>{formatPrice(total)}</strong></div>
      ) : (
        <div className="summary-total">
          <span>{paymentMethod === "bank_transfer" ? "Total estimado" : "Total a pagar ahora"}</span>
          <strong>{freight === null ? "Por coordinar" : formatPrice(total + freight)}</strong>
        </div>
      )}
      <PaymentMethodChoices
        available={settings.bank_transfer_available}
        value={paymentMethod}
        onChange={setPaymentMethod}
      />
      {error ? <p className="checkout-error">{error}</p> : null}
      {paymentMethod === "mercadopago" && !mercadoPagoAvailable ? <p className="checkout-error" role="status">El despacho requiere cotización. Coordina el total con la tienda antes de pagar.</p> : null}
      <button disabled={loading || (paymentMethod === "mercadopago" && !mercadoPagoAvailable)}>
        {loading ? <span className="spinner" aria-hidden="true" /> : <LockKey />}
        {loading ? "Procesando…" : paymentMethod === "bank_transfer" ? "Crear pedido por transferencia" : "Pagar con Mercado Pago"}
      </button>
      {whatsappHref ? <a className="whatsapp-button" href={whatsappHref} target="_blank" rel="noreferrer">{fulfillmentMethod === "pickup" ? "Coordinar horario de retiro por WhatsApp" : "Coordinar despacho por WhatsApp"}</a> : null}
      <small>
        {paymentMethod === "bank_transfer" ? "El pedido quedará pendiente hasta confirmar el pago." : "Pago procesado de forma segura por Mercado Pago."}
      </small>
    </aside>
  </form>;
}
