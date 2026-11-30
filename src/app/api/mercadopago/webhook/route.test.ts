import { beforeEach, describe, expect, it, vi } from "vitest";

const { getPayment, rpc, maybeSingle } = vi.hoisted(() => ({
  getPayment: vi.fn(),
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("mercadopago", () => ({
  InvalidWebhookSignatureError: class InvalidWebhookSignatureError extends Error {},
  MercadoPagoConfig: class MercadoPagoConfig {},
  Payment: class Payment { get = getPayment; },
  WebhookSignatureValidator: { validate: vi.fn() },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    rpc,
  }),
}));

describe("Mercado Pago webhook status handling", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "test-secret");
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "test-token");
    maybeSingle.mockResolvedValue({ data: { id: "order-1", total: 2500, payment_method: "mercadopago" } });
    getPayment.mockResolvedValue({ id: 123, external_reference: "order-1", transaction_amount: 2500, status: "approved" });
    rpc.mockResolvedValue({ error: null });
  });

  it("routes every signed status through the atomic transition RPC without direct order updates", async () => {
    getPayment.mockResolvedValueOnce({ id: 123, external_reference: "order-1", transaction_amount: 2500, status: "cancelled" });
    const { POST } = await import("./route");
    const response = await POST(new Request("https://shop.test/api/mercadopago/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": "signed", "x-request-id": "request" },
      body: JSON.stringify({ type: "payment", data: { id: 123 } }),
    }));

    expect(response.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("process_mercadopago_payment", {
      p_order_id: "order-1", p_payment_id: "123", p_provider_status: "cancelled",
    });
  });

  it("does not acknowledge an event that failed to persist", async () => {
    rpc.mockResolvedValueOnce({ error: new Error("database unavailable") });
    const { POST } = await import("./route");
    const response = await POST(new Request("https://shop.test/api/mercadopago/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": "signed", "x-request-id": "request" },
      body: JSON.stringify({ type: "payment", data: { id: 123 } }),
    }));

    expect(response.status).toBe(500);
  });

  it("does not process a payment when the local order lookup fails", async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: new Error("database unavailable") });
    const { POST } = await import("./route");
    const response = await POST(new Request("https://shop.test/api/mercadopago/webhook", {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": "signed", "x-request-id": "request" },
      body: JSON.stringify({ type: "payment", data: { id: 123 } }),
    }));

    expect(response.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });
});
