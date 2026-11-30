import { notFound } from "next/navigation";
import { PaymentStatus } from "@/components/payment-status";
import { getStoreSettings } from "@/lib/store-settings";

const statuses = ["exitoso", "pendiente", "fallido"] as const;
export const generateStaticParams = () => statuses.map((status) => ({ status }));

export default async function StatusPage({ params, searchParams }: { params: Promise<{ status: string }>; searchParams: Promise<{ fulfillment_method?: string | string[] }> }) {
  const { status } = await params;
  const query = await searchParams;
  if (!statuses.includes(status as (typeof statuses)[number])) notFound();
  const fulfillmentMethod = query.fulfillment_method === "pickup" || query.fulfillment_method === "delivery" ? query.fulfillment_method : null;
  const settings = fulfillmentMethod === "pickup" ? await getStoreSettings() : null;
  return <PaymentStatus status={status as (typeof statuses)[number]} fulfillmentMethod={fulfillmentMethod} fulfillmentInstructions={settings?.pickup_instructions ?? ""} />;
}
