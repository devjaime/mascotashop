import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaymentMethodChoices } from "./payment-method-choices";

describe("PaymentMethodChoices", () => {
  it("renders both available payment methods with Mercado Pago selected by default", () => {
    const markup = renderToStaticMarkup(
      <PaymentMethodChoices available value="mercadopago" onChange={vi.fn()} />,
    );

    expect(markup).toContain("<fieldset");
    expect(markup).toContain("<legend>Forma de pago</legend>");
    expect(markup).toMatch(/<input(?=[^>]*value="mercadopago")(?=[^>]*checked="")[^>]*>/);
    expect(markup).toContain('value="bank_transfer"');
    expect(markup).toContain("Transferencia bancaria");
    expect(markup).not.toMatch(/<input(?=[^>]*value="bank_transfer")(?=[^>]*checked="")[^>]*>/);
  });

  it("renders transfer as selected when the current selection is bank transfer", () => {
    const markup = renderToStaticMarkup(
      <PaymentMethodChoices available value="bank_transfer" onChange={vi.fn()} />,
    );

    expect(markup).toMatch(/<input(?=[^>]*value="bank_transfer")(?=[^>]*checked="")[^>]*>/);
    expect(markup).not.toMatch(/<input(?=[^>]*value="mercadopago")(?=[^>]*checked="")[^>]*>/);
  });

  it("hides the payment choices when bank transfer is unavailable", () => {
    const markup = renderToStaticMarkup(
      <PaymentMethodChoices available={false} value="mercadopago" onChange={vi.fn()} />,
    );

    expect(markup).toBe("");
    expect(markup).not.toContain("Transferencia bancaria");
  });
});
