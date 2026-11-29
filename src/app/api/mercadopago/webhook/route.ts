import { NextResponse } from "next/server";
import { InvalidWebhookSignatureError, MercadoPagoConfig, Payment, WebhookSignatureValidator } from "mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const dataId = String(body?.data?.id ?? "");
    if (body?.type !== "payment" || !dataId) return NextResponse.json({ ok: true });
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
    if (!secret) return NextResponse.json({ error: "Webhook no configurado" }, { status: 503 });
    WebhookSignatureValidator.validate({ xSignature: request.headers.get("x-signature") ?? "", xRequestId: request.headers.get("x-request-id") ?? "", dataId, secret });
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!accessToken) throw new Error("Mercado Pago no configurado");
    const payment = await new Payment(new MercadoPagoConfig({ accessToken })).get({ id: dataId });
    const orderId = payment.external_reference;
    if (!orderId) return NextResponse.json({ ok: true });
    const admin = createAdminClient();
    const { data: order } = await admin.from("orders").select("id,total,payment_method").eq("id", orderId).maybeSingle();
    if (!order) return NextResponse.json({ ok: true });
    if (order.payment_method !== "mercadopago") return NextResponse.json({ ok: true });
    if (Number(payment.transaction_amount) !== order.total) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
    if (payment.status === "approved") {
      const { error: confirmationError } = await admin.rpc("confirm_order_payment", { p_order_id: order.id, p_payment_id: String(payment.id) });
      if (confirmationError) return NextResponse.json({ error: "No se pudo confirmar el pago." }, { status: 500 });
    }
    else if (["rejected", "cancelled", "refunded"].includes(payment.status ?? "")) {
      await admin.from("orders").update({ payment_status: payment.status, status: payment.status === "rejected" ? "payment_failed" : "cancelled", mp_payment_id: String(payment.id) }).eq("id", order.id);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
    console.error("mp_webhook_error", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
