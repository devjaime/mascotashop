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
    const { data: order, error: orderLookupError } = await admin.from("orders").select("id,total,payment_method").eq("id", orderId).maybeSingle();
    if (orderLookupError) return NextResponse.json({ error: "No se pudo validar el pedido." }, { status: 500 });
    if (!order || order.payment_method !== "mercadopago") return NextResponse.json({ ok: true });
    const providerStatus = payment.status ?? "";
    if (!["approved", "pending", "in_process", "rejected", "cancelled", "refunded", "charged_back"].includes(providerStatus)) return NextResponse.json({ ok: true });
    const transactionAmount = Number(payment.transaction_amount);
    if (!Number.isFinite(transactionAmount) || transactionAmount !== order.total) {
      return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
    }
    const { error: eventError } = await admin.rpc("process_mercadopago_payment", {
      p_order_id: order.id,
      p_payment_id: String(payment.id),
      p_provider_status: providerStatus,
    });
    if (eventError) return NextResponse.json({ error: "No se pudo registrar el estado del pago." }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
    console.error("mp_webhook_error", error);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
