import { NextResponse } from "next/server";
import { MercadoPagoConfig, Preference } from "mercadopago";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStoreSettings, shippingCost } from "@/lib/store-settings";

export const runtime = "nodejs";

const schema = z.object({
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(20) })).min(1).max(30)
    .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, "No repitas productos."),
  paymentMethod: z.enum(["mercadopago", "bank_transfer"]).optional().default("mercadopago"),
  customer: z.object({
    name: z.string().trim().min(3).max(120), email: z.string().email(), phone: z.string().trim().min(8).max(30),
    region: z.string().trim().min(2).max(80), commune: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(200), notes: z.string().max(500).optional().default(""),
  }),
});

const getUrl = (request: Request) => (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : new URL(request.url).origin)).replace(/\/$/, "");

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Revisa los datos de contacto, entrega y productos." }, { status: 400 });

    const admin = createAdminClient();
    const { data: products, error } = await admin.from("products").select("id,slug,name,description,price,stock,active").in("slug", parsed.data.items.map((item) => item.productId));
    if (error || !products || products.length !== parsed.data.items.length) throw new Error("No pudimos validar el catálogo.");
    const quantities = new Map(parsed.data.items.map((item) => [item.productId, item.quantity]));
    const rows = products.map((product) => {
      const quantity = quantities.get(product.slug)!;
      if (!product.active || product.stock < quantity) throw new Error(`${product.name} ya no tiene stock suficiente.`);
      return { product, quantity };
    });

    if (parsed.data.paymentMethod === "bank_transfer") {
      const { data: bankSettings } = await admin.from("bank_transfer_settings").select("enabled,bank_name,account_type,account_number,rut,email,account_holder,shipping_instructions").eq("id", true).maybeSingle();
      if (!bankSettings?.enabled) return NextResponse.json({ error: "La transferencia bancaria no está disponible." }, { status: 400 });
      const { data: orderData, error: orderError } = await admin.rpc("create_bank_transfer_order", {
        p_customer: parsed.data.customer,
        p_items: parsed.data.items,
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
    const subtotal = rows.reduce((sum, row) => sum + row.product.price * row.quantity, 0);
    const settings = await getStoreSettings();
    const freight = shippingCost(settings, subtotal);
    const total = subtotal + freight;
    const customer = parsed.data.customer;
    const { data: order, error: orderError } = await admin.from("orders").insert({
      customer_name: customer.name, customer_email: customer.email, customer_phone: customer.phone,
      shipping_address: customer.address, shipping_commune: customer.commune, shipping_region: customer.region,
      customer_notes: customer.notes, shipping_method: settings.shipping_mode, shipping_cost: freight, subtotal, total,
      payment_method: "mercadopago",
    }).select("id").single();
    if (orderError || !order) throw new Error("No pudimos registrar el pedido.");
    const { error: itemsError } = await admin.from("order_items").insert(rows.map((row) => ({
      order_id: order.id, product_id: row.product.id, product_slug: row.product.slug, product_name: row.product.name,
      unit_price: row.product.price, quantity: row.quantity,
    })));
    if (itemsError) throw new Error("No pudimos registrar los productos del pedido.");

    const url = getUrl(request);
    const preference = await new Preference(new MercadoPagoConfig({ accessToken: token, options: { timeout: 8000 } })).create({ body: {
      items: [...rows.map((row) => ({ id: row.product.slug, title: row.product.name, description: row.product.description, quantity: row.quantity, currency_id: "CLP", unit_price: row.product.price })), ...(freight ? [{ id: "shipping", title: "Despacho", quantity: 1, currency_id: "CLP", unit_price: freight }] : [])],
      payer: { name: customer.name, email: customer.email, phone: { number: customer.phone }, address: { street_name: customer.address } },
      back_urls: { success: `${url}/pago/exitoso`, failure: `${url}/pago/fallido`, pending: `${url}/pago/pendiente` },
      notification_url: `${url}/api/mercadopago/webhook`, auto_return: "approved", external_reference: order.id, statement_descriptor: "MASCOTASSHOP",
    } });
    if (!preference.init_point) throw new Error("Mercado Pago no devolvió una URL de pago.");
    await admin.from("orders").update({ mp_preference_id: preference.id }).eq("id", order.id);
    return NextResponse.json({ checkoutUrl: preference.init_point });
  } catch (error) {
    console.error("checkout_error", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "No pudimos iniciar el pago." }, { status: 500 });
  }
}
