import { AdminNav } from "@/components/admin/admin-nav";
import { SubmitButton } from "@/components/admin/submit-button";
import { requireAdminUser } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { confirmBankTransferPayment, updateOrder } from "../actions";

const paymentStatusClass = (status: string) => status === "approved" ? "is-approved" : status === "pending" || status === "in_process" ? "is-pending" : status === "rejected" || status === "cancelled" ? "is-failed" : "";

export default async function OrdersPage() {
  const { supabase } = await requireAdminUser();
  const [{ data: orders }, { data: paymentReviews }] = await Promise.all([
    supabase.from("orders").select("id,order_number,customer_name,customer_email,customer_phone,shipping_region,shipping_commune,shipping_address,fulfillment_method,fulfillment_instructions,subtotal,shipping_cost,shipping_method,total,status,payment_status,payment_method,tracking_code,tracking_url,created_at,order_items(product_name,quantity)").order("created_at", { ascending: false }),
    supabase.from("order_payment_reviews").select("id,order_id,provider_payment_id,provider_status,details,created_at").order("created_at", { ascending: false }),
  ]);
  return <main className="admin-shell"><AdminNav active="orders"/><section className="admin-content">
    <header><div><span className="eyebrow">Ventas</span><h1>Pedidos</h1><p>Compras, pagos y seguimiento de despachos.</p></div></header>
    <div className="order-admin-list">{orders?.length ? orders.map((order) => <article className="order-admin-card" key={order.id}>
      <div><small>Pedido #{order.order_number}</small><h2>{order.customer_name}</h2><p>{order.customer_email} · {order.customer_phone}</p>
        <p><strong>Entrega:</strong> {order.fulfillment_method === "pickup" ? "Retiro en tienda" : order.fulfillment_method === "delivery" ? "Despacho" : "Sin selección (pedido anterior)"}</p>
        {order.fulfillment_method === "pickup" ? <p><strong>Lugar e instrucciones de retiro:</strong> {order.fulfillment_instructions || "No había instrucciones configuradas al crear el pedido."}</p> : order.fulfillment_method === "delivery" ? <p>{order.shipping_address}, {order.shipping_commune}, {order.shipping_region}</p> : null}
        <p>{order.order_items.map((item) => `${item.quantity}× ${item.product_name}`).join(" · ")}</p>
        <p>Pago: {order.payment_method === "bank_transfer" ? "Transferencia bancaria" : "Mercado Pago"} · {order.payment_status}</p>
        {paymentReviews?.filter((review) => review.order_id === order.id).map((review) => <p className="payment-review-alert" key={review.id} role="status"><strong>Revisión manual de pago:</strong> {review.details} Estado: {review.provider_status}. Pago: {review.provider_payment_id}.</p>)}
        {order.payment_method === "bank_transfer" && order.payment_status === "pending" ? <form action={confirmBankTransferPayment}><input type="hidden" name="id" value={order.id}/>{order.shipping_method === "coordinate" ? <label>Despacho acordado (CLP; indica 0 para retiro)<input name="shipping_cost" type="number" min="0" step="1" required/><small>Actualiza el total al confirmar que recibiste el monto acordado.</small></label> : null}<SubmitButton pendingLabel="Confirmando…">Confirmar transferencia recibida</SubmitButton></form> : null}
      </div><div><strong>{order.payment_status === "pending" && order.shipping_method === "coordinate" ? `Subtotal: ${formatPrice(order.subtotal)} · despacho por coordinar` : formatPrice(order.total)}</strong><span className={`status-pill ${paymentStatusClass(order.payment_status)}`}>{order.payment_status}</span>
        <form action={updateOrder}><input type="hidden" name="id" value={order.id}/>
          <select name="status" defaultValue={order.status}><option value="paid">Pagado</option><option value="preparing">Preparando</option><option value="shipped">Enviado</option><option value="delivered">Entregado</option><option value="cancelled">Cancelado</option></select>
          <input name="tracking_code" placeholder="Código seguimiento" defaultValue={order.tracking_code??""}/><input name="tracking_url" type="url" placeholder="URL seguimiento" defaultValue={order.tracking_url??""}/><SubmitButton pendingLabel="Actualizando…">Actualizar</SubmitButton>
        </form>
      </div>
    </article>) : <div className="admin-empty"><h2>Aún no hay pedidos</h2><p>Las compras iniciadas con Mercado Pago aparecerán aquí.</p></div>}</div>
  </section></main>;
}
