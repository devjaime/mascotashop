"use client";

import { useRef, useState, type FormEvent } from "react";
import { updateBankTransferSettings, updateStoreSettings } from "@/app/admin/actions";
import type { BankTransferSettings } from "@/lib/bank-transfer";
import type { StoreSettings } from "@/lib/store-settings";
import { SubmitButtonView } from "./submit-button";

type SaveResult = { ok: boolean; message: string };
type Feedback = { state: "idle" | "pending" | "success" | "error"; message: string };
const idle: Feedback = { state: "idle", message: "" };

function SettingsForm({ action, children, buttonLabel }: { action: (data: FormData) => Promise<SaveResult>; children: React.ReactNode; buttonLabel: string }) {
  const [feedback, setFeedback] = useState<Feedback>(idle);
  const busy = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setFeedback({ state: "pending", message: "Guardando cambios…" });
    try {
      const result = await action(new FormData(event.currentTarget));
      setFeedback({ state: result.ok ? "success" : "error", message: result.message });
    } catch {
      setFeedback({ state: "error", message: "No se pudieron guardar los cambios. Reintenta sin perder los datos ingresados." });
    } finally {
      busy.current = false;
    }
  }
  return <form onSubmit={submit} onChange={() => { if (feedback.state !== "idle" && feedback.state !== "pending") setFeedback(idle); }} className="product-form settings-form">
    {children}
    <div className="form-actions"><p className={`settings-feedback ${feedback.state}`} role="status" aria-live="polite">{feedback.message}</p><SubmitButtonView pending={feedback.state === "pending"} pendingLabel="Guardando…">{buttonLabel}</SubmitButtonView></div>
  </form>;
}

export function SettingsForms({ settings, bankTransfer }: { settings: Omit<StoreSettings, "bank_transfer_available"> | null; bankTransfer: BankTransferSettings | null }) {
  return <>
    <SettingsForm action={updateStoreSettings} buttonLabel="Guardar contacto y envío">
      <h2>Contacto y redes</h2><div className="form-grid">
        <label>Correo público<input name="contact_email" type="email" maxLength={254} defaultValue={settings?.contact_email ?? ""}/></label>
        <label>Teléfono de contacto (WhatsApp)<input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="+56 9 1234 5678" defaultValue={settings?.whatsapp ?? ""}/><small>Se usa para las consultas por teléfono y WhatsApp. Incluye el código de país.</small></label>
        <label>Instagram<input name="instagram" maxLength={31} defaultValue={settings?.instagram ?? ""}/><small>Solo el nombre de usuario; puedes incluir @.</small></label>
        <label>Facebook URL<input name="facebook" type="url" maxLength={500} defaultValue={settings?.facebook ?? ""}/></label>
        <label>TikTok<input name="tiktok" maxLength={31} defaultValue={settings?.tiktok ?? ""}/></label>
      </div>
      <h2>Despachos y retiro</h2><div className="form-grid">
        <label>Modalidad<select name="shipping_mode" defaultValue={settings?.shipping_mode ?? "coordinate"}><option value="coordinate">Coordinar después</option><option value="flat_rate">Tarifa fija</option><option value="shipit">Shipit (requiere credenciales)</option></select></label>
        <label>Tarifa fija CLP<input name="flat_shipping_rate" type="number" min="0" step="1" defaultValue={settings?.flat_shipping_rate ?? 0}/></label>
        <label>Envío gratis desde CLP<input name="free_shipping_threshold" type="number" min="0" step="1" defaultValue={settings?.free_shipping_threshold ?? ""}/></label>
        <label>Aviso visible<input name="shipping_notice" maxLength={200} defaultValue={settings?.shipping_notice ?? ""}/></label>
        <label className="full-field">Dirección e instrucciones de retiro<textarea name="pickup_instructions" maxLength={500} defaultValue={settings?.pickup_instructions ?? ""}/><small>Indica la dirección y cómo coordinar el retiro. Solo se mostrará si habilitas el retiro.</small></label>
      </div><div className="form-checks"><label><input name="pickup_enabled" type="checkbox" defaultChecked={settings?.pickup_enabled ?? false}/> Permitir retiro</label></div>
    </SettingsForm>
    <SettingsForm action={updateBankTransferSettings} buttonLabel="Guardar transferencia">
      <h2>Transferencia bancaria</h2><div className="form-checks"><label><input name="bank_transfer_enabled" type="checkbox" defaultChecked={bankTransfer?.enabled ?? false}/> Habilitar transferencia bancaria</label></div>
      <p>Con tarifa fija se muestra el total de la compra. Si el despacho se coordina, el cliente debe esperar la confirmación del costo antes de transferir; al confirmar el pago, indica el costo acordado o 0 para retiro.</p>
      <div className="form-grid">
        <label>Banco<input name="bank_name" maxLength={100} defaultValue={bankTransfer?.bank_name ?? ""}/></label>
        <label>Tipo de cuenta<select name="account_type" defaultValue={bankTransfer?.account_type ?? ""}><option value="">Selecciona</option><option value="corriente">Cuenta corriente</option><option value="vista">Cuenta vista</option><option value="ahorro">Cuenta de ahorro</option></select></label>
        <label>Número de cuenta<input name="account_number" maxLength={40} defaultValue={bankTransfer?.account_number ?? ""}/></label>
        <label>RUT<input name="rut" maxLength={20} defaultValue={bankTransfer?.rut ?? ""}/></label>
        <label>Correo para comprobante<input name="bank_email" type="email" maxLength={254} defaultValue={bankTransfer?.email ?? ""}/></label>
        <label>Titular (opcional)<input name="account_holder" maxLength={120} defaultValue={bankTransfer?.account_holder ?? ""}/></label>
        <label className="full-field">Instrucciones de envío o retiro<textarea name="bank_shipping_instructions" maxLength={500} defaultValue={bankTransfer?.shipping_instructions ?? ""}/><small>Indica cómo coordinar; no agregues una dirección si no corresponde.</small></label>
      </div>
    </SettingsForm>
  </>;
}
