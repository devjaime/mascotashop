import { NextResponse } from "next/server";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStoreSettings } from "@/lib/store-settings";
import { isMercadoPagoAvailableForFulfillment, type FulfillmentMethod } from "@/lib/order-fulfillment";

export const runtime = "nodejs";

const schema = z.object({
  fulfillmentMethod: z.enum(["delivery", "pickup"]),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(30)
    .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, "No repitas productos."),
  paymentMethod: z.enum(["mercadopago", "bank_transfer"]).optional().default("mercadopago"),
  customer: z.object({
    name: z.string().trim().min(3).max(120), email: z.string().email(), phone: z.string().trim().min(8).max(30),
    region: z.string().trim().max(80).optional().default(""), commune: z.string().trim().max(80).optional().default(""),
    address: z.string().trim().max(200).optional().default(""), notes: z.string().max(500).optional().default(""),
  }),
}).superRefine((value, context) => {
  if (value.fulfillmentMethod === "delivery") {
    for (const [field, minimum] of [["region", 2], ["commune", 2], ["address", 5]] as const) {
      if (value.customer[field].trim().length < minimum) context.addIssue({ code: "custom", path: ["customer", field], message: "Completa los datos de despacho." });
    }
  }
});

const getUrl = (request: Request) => (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : new URL(request.url).origin)).replace(/\/$/, "");

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Revisa los datos de contacto, entrega y productos." }, { status: 400 });

    const admin = createAdminClient();
    if (parsed.data.paymentMethod === "bank_transfer") {
      const { data: bankSettings } = await admin.from("bank_transfer_settings").select("enabled,bank_name,account_type,account_number,rut,email,account_holder,shipping_instructions").eq("id", true).maybeSingle();
      if (!bankSettings?.enabled) return NextResponse.json({ error: "La transferencia bancaria no está disponible." }, { status: 400 });
      const { data: orderData, error: orderError } = await admin.rpc("create_checkout_order", {
        p_customer: parsed.data.customer,
        p_items: parsed.data.items,
        p_fulfillment_method: parsed.data.fulfillmentMethod,
        p_payment_method: parsed.data.paymentMethod,
      });
      const order = Array.isArray(orderData) ? orderData[0] : orderData;
      if (orderError || !order) throw new Error("No pudimos registrar el pedido por transferencia.");
      return NextResponse.json({
        paymentMethod: "bank_transfer",
        order: {
          number: order.order_number,
          subtotal: order.subtotal,
          shipping: order.shipping_method === "coordinate" ? null : order.shipping_cost,
          total: order.shipping_method === "coordinate" ? null : order.total,
          shippingMode: order.shipping_method,
          fulfillmentMethod: order.fulfillment_method,
          fulfillmentInstructions: order.fulfillment_instructions,
        },
        instructions: {
          bank_name: bankSettings.bank_name,
          account_type: bankSettings.account_type,
          account_number: bankSettings.account_number,
          rut: bankSettings.rut,
          email: bankSettings.email,
          account_holder: bankSettings.account_holder,
          shipping_instructions: bankSettings.shipping_instructions,
        },
      });
    }

    const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!token || !process.env.MERCADOPAGO_WEBHOOK_SECRET) return NextResponse.json({ error: "Mercado Pago aún no está configurado de forma segura." }, { status: 503 });
    const settings = await getStoreSettings();
    const fulfillmentMethod: FulfillmentMethod = parsed.data.fulfillmentMethod;
    if (!isMercadoPagoAvailableForFulfillment(fulfillmentMethod, settings.shipping_mode)) {
      return NextResponse.json({ error: "El despacho debe cotizarse y confirmarse antes de pagar. Coordina el total con la tienda." }, { status: 400 });
    }
    const customer = parsed.data.customer;
    const { data: orderData, error: orderError } = await admin.rpc("create_checkout_order", {
      p_customer: customer,
      p_items: parsed.data.items,
      p_fulfillment_method: fulfillmentMethod,
      p_payment_method: "mercadopago",
    });
    const order = Array.isArray(orderData) ? orderData[0] : orderData;
    if (orderError || !order) throw new Error("No pudimos registrar el pedido.");
    const { data: orderItems, error: itemsError } = await admin.from("order_items").select("product_slug,product_name,unit_price,quantity").eq("order_id", order.order_id);
    if (itemsError || !orderItems?.length) throw new Error("No pudimos leer los productos del pedido.");

    const url = getUrl(request);
    const preference = await new Preference(new MercadoPagoConfig({ accessToken: token, options: { timeout: 8000 } })).create({ body: {
      items: [...orderItems.map((item) => ({ id: item.product_slug, title: item.product_name, quantity: item.quantity, currency_id: "CLP", unit_price: item.unit_price })), ...(order.shipping_cost ? [{ id: "shipping", title: "Despacho", quantity: 1, currency_id: "CLP", unit_price: order.shipping_cost }] : [])],
      payer: { name: customer.name, email: customer.email, phone: { number: customer.phone }, ...(fulfillmentMethod === "delivery" ? { address: { street_name: customer.address } } : {}) },
      back_urls: { success: `${url}/pago/exitoso?fulfillment_method=${fulfillmentMethod}`, failure: `${url}/pago/fallido?fulfillment_method=${fulfillmentMethod}`, pending: `${url}/pago/pendiente?fulfillment_method=${fulfillmentMethod}` },
      notification_url: `${url}/api/mercadopago/webhook`, auto_return: "approved", external_reference: order.order_id, statement_descriptor: "MASCOTASSHOP",
    } });
    if (!preference.init_point) throw new Error("Mercado Pago no devolvió una URL de pago.");
    await admin.from("orders").update({ mp_preference_id: preference.id }).eq("id", order.order_id);
    return NextResponse.json({ checkoutUrl: preference.init_point });
  } catch (error) {
    console.error("checkout_error", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos iniciar el pago." }, { status: 500 });
  }
}
