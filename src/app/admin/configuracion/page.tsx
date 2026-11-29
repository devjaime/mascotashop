import { AdminNav } from "@/components/admin/admin-nav";
import { SettingsForms } from "@/components/admin/settings-forms";
import { requireAdminUser } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function SettingsPage() {
  const { supabase } = await requireAdminUser();
  const [{ data: settings }, { data: bankTransfer }] = await Promise.all([
    supabase.from("store_settings").select("*").eq("id", true).single(),
    createAdminClient().from("bank_transfer_settings").select("enabled,bank_name,account_type,account_number,rut,email,account_holder,shipping_instructions").eq("id", true).single(),
  ]);

  return <main className="admin-shell"><AdminNav active="settings"/><section className="admin-content">
    <header><div><span className="eyebrow">Configuración</span><h1>Tienda y envíos</h1><p>Actualiza los canales comerciales y la forma de despacho.</p></div></header>
    <SettingsForms settings={settings} bankTransfer={bankTransfer}/>
    <section className="product-form settings-form" aria-labelledby="mp-setup-heading">
      <h2 id="mp-setup-heading">Activar Mercado Pago Chile</h2>
      <p>Esta guía es para administradores. Completarla no activa el cobro automáticamente: el equipo técnico debe configurar y verificar la integración.</p>
      <ol>
        <li>En <strong>Mercado Pago → Tus integraciones</strong>, crea o selecciona tu aplicación de Checkout Pro y entrega las credenciales de prueba al responsable técnico por un canal seguro.</li>
        <li>En Vercel, configura <code>MERCADOPAGO_ACCESS_TOKEN</code> y <code>MERCADOPAGO_WEBHOOK_SECRET</code> como variables privadas del servidor. Nunca uses <code>NEXT_PUBLIC_</code> ni pegues secretos en este panel o en el repositorio.</li>
        <li>Publica y verifica el dominio HTTPS definitivo. En Webhooks de la aplicación configura notificaciones de pagos hacia <code>https://TU-DOMINIO/api/mercadopago/webhook</code> usando el dominio real, no el texto de ejemplo.</li>
        <li>Prueba con credenciales y cuentas de prueba: pago aprobado, pendiente y fallido; verifica que solo las notificaciones con firma válida puedan confirmar pedidos.</li>
        <li>Solo después de verificar todo, configura las credenciales productivas en el ambiente Production de Vercel y repite una compra controlada.</li>
      </ol>
      <p>Si falta la firma de Webhooks o el dominio no es el definitivo, no actives pagos productivos. Consulta la <a href="https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/overview" target="_blank" rel="noreferrer">guía oficial de Checkout Pro</a> y la <a href="https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/payment-notifications" target="_blank" rel="noreferrer">guía oficial de notificaciones</a>.</p>
    </section>
  </section></main>;
}
