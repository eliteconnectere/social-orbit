export async function submitPromotionOrder(order, supabase) {
  let fulfillmentMode = "manual";
  let providerOrderId = null;

  // Provider API fulfillment stays disabled unless explicitly configured server-side.
  const providerUrl = process.env.FULFILLMENT_PROVIDER_API_URL;
  const providerKey = process.env.FULFILLMENT_PROVIDER_API_KEY;
  if (order.fulfillment_mode === "provider_api" && providerUrl && providerKey) {
    const response = await fetch(providerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${providerKey}`
      },
      body: JSON.stringify({
        service: order.service,
        link: order.target_url,
        quantity: order.quantity
      })
    });
    if (!response.ok) {
      throw new Error(`Fulfillment provider returned ${response.status}`);
    }
    const result = await response.json();
    providerOrderId = String(result.order ?? result.order_id ?? result.id ?? "");
    if (!providerOrderId) throw new Error("Provider response did not include an order ID.");
    fulfillmentMode = "provider_api";
  }

  const payload = {
    ...order,
    fulfillment_mode: fulfillmentMode,
    provider_order_id: providerOrderId,
    status: "pending_fulfillment"
  };

  console.info("[Social Orbit] Saving promotion request for fulfillment:", {
    service: payload.service,
    quantity: payload.quantity,
    fulfillment_mode: payload.fulfillment_mode
  });

  const { data, error } = await supabase
    .from("promotion_requests")
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}
