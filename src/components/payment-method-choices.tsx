export type PaymentMethod = "mercadopago" | "bank_transfer";

type PaymentMethodChoicesProps = {
  available: boolean;
  value: PaymentMethod;
  onChange: (paymentMethod: PaymentMethod) => void;
};

export function PaymentMethodChoices({ available, value, onChange }: PaymentMethodChoicesProps) {
  if (!available) return null;

  return (
    <fieldset className="payment-methods">
      <legend>Forma de pago</legend>
      <label>
        <input
          type="radio"
          name="paymentMethod"
          value="mercadopago"
          checked={value === "mercadopago"}
          onChange={() => onChange("mercadopago")}
        />
        Mercado Pago
      </label>
      <label>
        <input
          type="radio"
          name="paymentMethod"
          value="bank_transfer"
          checked={value === "bank_transfer"}
          onChange={() => onChange("bank_transfer")}
        />
        Transferencia bancaria
      </label>
    </fieldset>
  );
}
