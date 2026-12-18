import { createClient } from "@supabase/supabase-js";
import { pricingConfig, calculatePrice } from "../src/pricing.js";
import { submitPromotionOrder } from "../lib/fulfillment.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return res.status(401).json({ error: "Sign in to submit an order." });

    const url = process.env.VITE_SUPABASE_URL;
    const publishableKey = process.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !publishableKey) {
      return res.status(500).json({ error: "Supabase server configuration is missing." });
    }

    const supabase = createClient(url, publishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) {
      return res.status(401).json({ error: "Your session expired. Please sign in again." });
    }

    const { serviceKey, target_url, goal_notes = "", quantity = 0 } = req.body || {};
    const serviceConfig = pricingConfig.services[serviceKey];
    if (!serviceConfig) return res.status(400).json({ error: "Choose a valid service." });
    if (typeof target_url !== "string" || !/^https:\/\//i.test(target_url.trim())) {
      return res.status(400).json({ error: "Enter a valid public HTTPS TikTok URL." });
    }

    let pricing;
    if (serviceConfig.quoteOnly) {
      pricing = { quantity: 1, unitPrice: 0, discountPercent: 0, totalPrice: 0 };
    } else {
      try {
        pricing = calculatePrice(serviceKey, Number(quantity));
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
    }

    const order = {
      user_id: authData.user.id,
      platform: "TikTok",
      service: serviceConfig.name,
      target_url: target_url.trim(),
      goal_notes: String(goal_notes).slice(0, 2000),
      quantity: pricing.quantity,
      unit_price_ngn: Number(pricing.unitPrice.toFixed(4)),
      discount_percent: pricing.discountPercent,
      total_price_ngn: pricing.totalPrice,
      fulfillment_mode: "manual",
      status: "pending_fulfillment"
    };

    const saved = await submitPromotionOrder(order, supabase);
    return res.status(201).json({ order: saved });
  } catch (error) {
    console.error("[Social Orbit] Order submission failed:", error);
    return res.status(500).json({ error: "We couldn't save your request. Please try again." });
  }
}
